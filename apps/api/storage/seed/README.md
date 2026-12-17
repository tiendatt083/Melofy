# Seed audio

`demo-track-001.mp3` … `demo-track-028.mp3` are 20-second tones generated locally with
`ffmpeg`'s `aevalsrc` (no third-party recordings or samples). They are dedicated to the
public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

Served read-only at `/api/v1/media/seed/<file>` with HTTP Range support. The API never
writes or deletes files in this folder.
