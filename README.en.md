# Dubbing for YouTube

[Español](README.md) · **English**

A Brave and Chrome extension for macOS that **reads YouTube subtitles aloud, in Spanish or English,** using the system voices. It lowers the original audio and can switch between a male and a female voice depending on who is speaking.

<p align="center"><img src="capturas/panel-en.png" width="318" alt="Extension settings panel"></p>

## Features

- **Dubs videos in other languages:** if there are no subtitles in your chosen language, it uses YouTube's automatic translation.
- **Auto mode:** measures the pitch of the original voice and picks a male or female voice for each sentence.
- **Lowers the original audio** while dubbing and restores it afterwards.
- **Follows the video:** speeds up when a sentence does not fit, and respects pauses, seeking and ads.
- **Learns the pace of each voice** and remembers it, for better timing from the first sentence.
- **Slow the video a little** (optional): if a sentence does not fit even at maximum speed, it slows the video down to 0.8×.
- **Subtitles always in your language** (optional), even without dubbing.
- **Menu in Spanish and English**, following the browser language.

## Requirements

- macOS with Brave, Chrome or another Chromium browser (version 111 or later).
- Recommended: download enhanced system voices, such as **Samantha** and **Daniel** for English, or **Mónica** and **Jorge** for Spanish.

You will find them in System Settings → Accessibility, in the section for spoken content. Then quit the browser with ⌘Q and open it again.

## Installation

1. Download this repository (**Code → Download ZIP**) and unzip it into a permanent folder.
2. Open `brave://extensions` or `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder.
4. Reload YouTube.

## Usage

Click the **EN** (or **ES**) button in the video controls. It turns yellow while dubbing is on. Click the extension icon for the settings:

| Setting | What it does |
|---|---|
| Dub into | Spanish or English |
| Who is speaking | Woman, Man or Auto |
| Normal speed | Usual pace of the voice |
| Maximum speed if it does not fit | How fast it can go in long sentences |
| Original audio volume | How loud the video is while dubbing |
| Slow the video a little if it does not fit | Slows the video, down to 0.8× at most, for sentences that do not fit |
| Hide subtitles while dubbing | Removes on-screen subtitles while dubbing is on |
| Subtitles always in English / Spanish | Translates the subtitles of each video if CC is on |

If conversations sound rushed, try 1.10× normal speed and 1.30× maximum speed.

## Limitations

- No subtitles, no dubbing.
- Quality depends on YouTube's subtitles and translation.
- Auto mode only tells low voices from high ones, not people apart. It can fail with loud music, mid-range voices or children.
- A change in the YouTube player can break the extension.

## Privacy

It collects no data, has no servers of its own and does not use the microphone. The video's audio is analyzed on your Mac and is not recorded. Settings are stored in the browser. The only requests it makes are to YouTube, to get the subtitles.

## License

[MIT](LICENSE). Personal project, not affiliated with YouTube, Google or Apple.
