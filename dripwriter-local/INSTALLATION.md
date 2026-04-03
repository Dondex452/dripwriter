# DripWriter Local - Installation & Troubleshooting

## Quick Start

### 1. Load the Extension in Chrome

1. Open Chrome and go to `chrome://extensions/`
2. **Enable Developer mode** (toggle switch in top-right corner)
3. Click **"Load unpacked"** button
4. Navigate to and select the `dripwriter-local` folder
5. The extension icon (blue with "DW") should appear in your toolbar

### 2. Using the Extension

1. **Open a Google Doc** at docs.google.com
2. **Click the extension icon** in your toolbar
3. **Paste your draft text** into the textarea
4. **Select a duration** (30 min to 7 days)
5. **Adjust humanization** (Low/Medium/High)
6. **Click Start** - watch it type!

---

## Troubleshooting

### Extension Icon Not Showing
- Make sure you enabled **Developer mode** on chrome://extensions/
- Try refreshing the extensions page (Ctrl+R or Cmd+R)
- Check if the extension is listed but disabled

### "Not on a Google Doc" Warning
- You must have a Google Doc tab open AND active
- Navigate to docs.google.com and open/create a document
- Click the extension icon while viewing the doc

### Nothing Happens When I Click Start
1. **Check console for errors:**
   - Right-click the extension icon → "Inspect popup"
   - Look in the Console tab for error messages
   
2. **Verify the content script loaded:**
   - In your Google Doc tab, press F12 (DevTools)
   - Go to Console tab
   - Look for "[DripWriter] Content script initialized"

3. **Try these fixes:**
   - Refresh the Google Doc tab
   - Close and reopen the extension popup
   - Reload the extension: chrome://extensions/ → click refresh icon on DripWriter

### Typing Stops Mid-Document
- This is normal if you close the Google Doc tab
- Keep the doc tab open for continuous typing
- If browser closes, progress is saved - just reopen the doc and click "Resume"

### Long Durations (6+ hours) Not Working
- For multi-hour/day drips, the extension uses Chrome Alarms
- The Google Doc tab must be open when typing occurs
- Progress is saved automatically - you can pause/resume anytime

### Text Not Appearing in Document
- Make sure the document is in **Edit mode** (not View-only)
- Click in the document body to focus it before starting
- Try scrolling to make sure you're seeing the latest content

---

## Technical Details

### Files Structure
```
dripwriter-local/
├── manifest.json           # Extension configuration
├── popup/                  # UI popup
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── background/             # Service worker
│   └── background.js
├── content/                # Google Docs interaction
│   └── content-script.js
├── utils/                  # Typing engine
│   └── typing-simulator.js
├── icons/                  # Extension icons
└── README.md
```

### Permissions Explained
- `storage` - Save progress and settings locally
- `activeTab` - Detect current Google Doc tab
- `scripting` - Inject content script into Google Docs
- `alarms` - Schedule typing for long durations
- `https://docs.google.com/*` - Only runs on Google Docs

### Data Privacy
✅ **100% local** - No data leaves your browser  
✅ **No tracking** - No analytics or telemetry  
✅ **No accounts** - No sign-up required  
✅ **No servers** - Everything runs in Chrome  

---

## Tips for Best Results

1. **Use Medium humanization** for most natural results
2. **Keep the doc tab visible** (don't minimize) for short durations
3. **Test with short text first** (100-200 chars) to verify it works
4. **For long documents**, use longer durations (6+ hours)
5. **Pause anytime** - progress saves automatically

---

## Support

If issues persist:
1. Check Chrome version (requires Chrome 88+)
2. Disable other extensions that might interfere
3. Try in an incognito window (enable extension for incognito)
4. Re-load the extension from chrome://extensions/
