package app.froggyquotes

import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import java.io.File
import java.nio.ByteBuffer

/**
 * The final video: the picture the WebView encoded (video-only MP4) plus the mixed soundtrack (16-bit PCM),
 * encoded to AAC with the phone's own encoder and muxed into one MP4 that TikTok, YouTube, Instagram and Facebook accept.
 */
object Mp4Audio {
    fun merge(videoOnly: File, pcm: ByteArray, sampleRate: Int, channels: Int, out: File) {
        // 1. PCM → AAC (kept in memory: a few hundred KB)
        val fmt = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, sampleRate, channels).apply {
            setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
            setInteger(MediaFormat.KEY_BIT_RATE, 192_000)
            setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384)
        }
        val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
        codec.configure(fmt, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        codec.start()
        val frameBytes = 2 * channels
        val samples = ArrayList<Pair<ByteArray, MediaCodec.BufferInfo>>()
        var audioFormat: MediaFormat? = null
        var offset = 0
        var inputDone = false
        val info = MediaCodec.BufferInfo()
        fun pts(byteOffset: Int) = byteOffset.toLong() / frameBytes * 1_000_000L / sampleRate
        while (true) {
            if (!inputDone) {
                val ii = codec.dequeueInputBuffer(10_000)
                if (ii >= 0) {
                    val buf = codec.getInputBuffer(ii)!!
                    buf.clear()
                    var n = minOf(buf.remaining(), pcm.size - offset)
                    n -= n % frameBytes
                    if (n <= 0) {
                        codec.queueInputBuffer(ii, 0, 0, pts(offset), MediaCodec.BUFFER_FLAG_END_OF_STREAM); inputDone = true
                    } else {
                        buf.put(pcm, offset, n); codec.queueInputBuffer(ii, 0, n, pts(offset), 0); offset += n
                    }
                }
            }
            val oi = codec.dequeueOutputBuffer(info, 10_000)
            if (oi == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                audioFormat = codec.outputFormat
            } else if (oi >= 0) {
                val ob = codec.getOutputBuffer(oi)!!
                if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0 && info.size > 0) {
                    val bytes = ByteArray(info.size); ob.position(info.offset); ob.get(bytes)
                    samples += bytes to MediaCodec.BufferInfo().apply { set(0, info.size, info.presentationTimeUs, info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM.inv()) }
                }
                codec.releaseOutputBuffer(oi, false)
                if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
            }
        }
        codec.stop(); codec.release()

        // 2. the picture's track + the AAC track → one MP4
        val ex = MediaExtractor(); ex.setDataSource(videoOnly.absolutePath)
        var vTrackIn = -1
        for (t in 0 until ex.trackCount) if (ex.getTrackFormat(t).getString(MediaFormat.KEY_MIME)?.startsWith("video/") == true) { vTrackIn = t; break }
        require(vTrackIn >= 0) { "no video track" }
        ex.selectTrack(vTrackIn)
        val mux = MediaMuxer(out.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        val vTrack = mux.addTrack(ex.getTrackFormat(vTrackIn))
        val aTrack = audioFormat?.let { mux.addTrack(it) } ?: -1
        mux.start()
        val buf = ByteBuffer.allocate(4 * 1024 * 1024)
        val vi = MediaCodec.BufferInfo()
        while (true) {
            vi.offset = 0
            vi.size = ex.readSampleData(buf, 0)
            if (vi.size < 0) break
            vi.presentationTimeUs = ex.sampleTime
            vi.flags = if (ex.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0
            mux.writeSampleData(vTrack, buf, vi)
            ex.advance()
        }
        if (aTrack >= 0) for ((bytes, bi) in samples) mux.writeSampleData(aTrack, ByteBuffer.wrap(bytes), bi)
        mux.stop(); mux.release(); ex.release()
    }
}
