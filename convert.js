// This browser worker only reads a user-selected MP3. No Suno URLs or uploads.
import {
  BlobSource, BufferSource, BufferTarget, Conversion, Input, MP3, MP4, Mp4OutputFormat, Output, Quality
} from "./vendor/mediabunny-1.66.8.min.js";

const unsupported = "このブラウザはMP3からAACへの変換に対応していません。iPhoneではSafari 26以降でお試しください。";

self.onmessage = async ({ data: file }) => {
  if (!self.AudioDecoder || !self.AudioEncoder) {
    postMessage({ error: unsupported });
    return;
  }
  const input = new Input({ source: new BlobSource(file), formats: [MP3] });
  try {
    const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
    const conversion = await Conversion.init({
      input, output,
      audio: { codec: "aac", quality: new Quality({ bitrate: 192000 }) },
      video: { discard: true },
      showWarnings: false
    });
    if (!conversion.isValid) {
      postMessage({ error: unsupported });
      return;
    }
    let last = -1;
    conversion.onProgress = fraction => {
      const progress = Math.floor(fraction * 100);
      if (progress !== last) postMessage({ progress });
      last = progress;
    };
    await conversion.execute();
    const buffer = output.target.buffer;
    // Check the audio track before offering the file, even if Safari defers audio preload.
    const result = new Input({ source: new BufferSource(buffer), formats: [MP4] });
    try {
      const track = await result.getPrimaryAudioTrack();
      if (!track || await track.getCodec() !== "aac" || !(await track.computeDuration() > 0)) throw Error();
    } finally {
      result.dispose();
    }
    postMessage({ buffer }, [buffer]);
  } catch {
    postMessage({ error: "変換できませんでした。元のMP3が再生できるか確認してください。" });
  } finally {
    input.dispose();
  }
};
