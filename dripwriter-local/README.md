# DripWriter Local

A **100% local** Chrome extension that slowly "drips" text into Google Docs with realistic human typing behavior. This is a complete local replica of dripwriter.com – no backend, no external API calls, everything runs in your browser.

## Features

- 🎯 **Realistic Typing Simulation**: Variable keystroke delays, natural pauses, and optional typos
- ⏱️ **Flexible Duration**: From 30 minutes to 7 days (or custom duration)
- 🎚️ **Humanization Levels**: Low, Medium, or High – controls typing variation, pause frequency, and typo rate
- 💾 **Persistent State**: Close your browser and resume later – progress is saved automatically
- 📊 **Live Progress**: Real-time progress bar, percentage, and estimated time remaining
- 🎨 **Modern UI**: Clean, dark-mode-friendly interface built with Tailwind CSS
- 🔒 **100% Local**: No data leaves your browser, no accounts, no subscriptions

## Installation

### Step 1: Download the Extension

1. Download or clone this repository
2. The extension folder should be named `dripwriter-local`

### Step 2: Load in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in the top-right corner)
3. Click **Load unpacked**
4. Select the `dripwriter-local` folder
5. The extension icon should appear in your toolbar

### Step 3: Pin the Extension (Optional)

Click the puzzle piece icon in Chrome's toolbar and pin DripWriter Local for easy access.

## How to Use

### Basic Usage

1. **Open a Google Doc** – Navigate to [docs.google.com](https://docs.google.com) and open or create a document
2. **Click the extension icon** – The popup will open
3. **Paste your draft** – Copy/paste your AI-generated text or any content into the text area
4. **Choose duration** – Select from preset durations (30 min, 1 hr, 2 hr, 6 hr, 12 hr, 24 hr, 48 hr, 7 days) or enter a custom duration
5. **Set humanization level** – Adjust the slider:
   - **Low**: Minimal variation, few pauses, almost no typos
   - **Medium**: Natural variation, occasional pauses, rare typos (recommended)
   - **High**: More variation, frequent pauses, occasional typos and corrections
6. **Click Start** – Watch as your text is typed naturally into the document!

### Controls

- **Start**: Begin dripping text into the active Google Doc
- **Pause**: Temporarily stop typing (progress is saved)
- **Resume**: Continue from where you left off
- **Stop**: Cancel the current drip and reset progress

### Long-Duration Drips

For durations of 6+ hours or days:

- The extension uses Chrome Alarms to wake up and continue typing even if you close the browser
- Simply keep the Google Doc tab open when you want typing to occur
- If you close the browser, it will resume when you reopen the doc (as long as the tab is reopened)
- Progress is continuously saved, so you can pause for days and resume exactly where you left off

## Technical Details

### File Structure

```
dripwriter-local/
├── manifest.json          # Extension manifest (MV3)
├── popup/
│   ├── popup.html         # Popup UI
│   ├── popup.css          # Custom styles
│   └── popup.js           # Popup logic
├── background/
│   └── background.js      # Service worker
├── content/
│   └── content-script.js  # Google Docs interaction
├── utils/
│   └── typing-simulator.js # Typing simulation engine
├── icons/                 # Extension icons
│   ├── icon-16.png
│   ├── icon-48.png
│   └── icon-128.png
└── README.md              # This file
```

### How It Works

1. **Popup UI**: Collects text, duration, and humanization settings
2. **Background Script**: Manages global state, handles alarms for long durations
3. **Content Script**: Injected into Google Docs, finds the editor element
4. **Typing Simulator**: Generates realistic keyboard events with:
   - Gaussian-distributed timing variations
   - Random thinking pauses at sentence/paragraph boundaries
   - Occasional typos with backspace-and-retype behavior
   - Proper event sequence (keydown → keypress → input → keyup)

### Permissions

- `storage`: Save progress and settings locally
- `activeTab`: Detect when you're on a Google Doc
- `scripting`: Inject content script into Google Docs
- `alarms`: Wake up for long-duration drips
- `https://docs.google.com/*`: Run on Google Docs pages

### Privacy

- **No data collection**: Everything stays in your browser
- **No external requests**: All processing is local
- **No accounts required**: Just install and use

## Tips & Best Practices

### For Best Results

1. **Keep the Google Doc tab visible** – Some browsers throttle background tabs
2. **Don't interact with the doc while dripping** – Let the extension do its work
3. **Use Medium humanization** – Provides the most natural-looking results
4. **Test with short durations first** – Try 30 minutes before committing to hours

### Troubleshooting

**"Not on a Google Doc" warning:**
- Make sure you have a Google Doc tab open and active
- The URL should be `https://docs.google.com/document/...`

**Text not appearing:**
- Click inside the document body to ensure it's focused
- Refresh the Google Doc tab and try again
- Check that the content script is loaded (look for `[DripWriter]` messages in console)

**Progress not saving:**
- Make sure you're not in Incognito mode (extensions can't save data there)
- Check that localStorage is enabled in your browser settings

**Long-duration drips not resuming:**
- Reopen the Google Doc tab after closing the browser
- The extension uses alarms to wake up, but the doc tab must be open

## Limitations

- **Browser must be running** for short-duration drips (under 6 hours)
- **Google Doc tab must be open** for typing to occur
- **Very long documents** (50,000+ characters) may take time to process
- **Complex formatting** in the source text won't be preserved (plain text only)

## Comparison to dripwriter.com

| Feature | DripWriter Local | dripwriter.com |
|---------|-----------------|----------------|
| Price | Free | Subscription |
| Data Storage | Local (your browser) | Cloud servers |
| Privacy | 100% private | Data stored on servers |
| Internet Required | No (after install) | Yes |
| Custom Durations | Unlimited | Limited by plan |
| Humanization | 3 levels | Multiple levels |

## Development

### Modifying the Extension

1. Make changes to the source files
2. Go to `chrome://extensions/`
3. Click the refresh icon on the DripWriter Local card
4. Test your changes

### Building for Distribution

To create a distributable `.crx` file:

1. Go to `chrome://extensions/`
2. Click "Pack extension"
3. Select the `dripwriter-local` folder
4. Choose a location for the `.crx` file

## License

This project is provided as-is for educational and personal use. Feel free to modify and distribute as needed.

## Support

If you encounter issues:

1. Check the browser console for error messages (`F12` → Console)
2. Try disabling other extensions that might interfere
3. Make sure you're using the latest version of Chrome
4. Verify that JavaScript is enabled in your browser

## Changelog

### Version 1.0.0
- Initial release
- Complete typing simulation engine
- Persistent state management
- Chrome Alarms for long-duration drips
- Modern Tailwind-based UI
- Three humanization levels
- Custom duration support

---

**Enjoy natural-looking Google Docs version history!** 🎉
