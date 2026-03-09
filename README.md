## Snake (static website)

### Run it

- **Fastest**: double-click `index.html`
- **Recommended** (local server; avoids any browser file restrictions):

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

### Share it with anyone (mobile-friendly link)

#### Easiest (no account): Netlify Drop

1. Open [Netlify Drop](https://app.netlify.com/drop)
2. Drag-and-drop this whole folder (or select the files):
   - `index.html`
   - `styles.css`
   - `script.js`
   - `manifest.webmanifest`
   - `sw.js`
   - `icon.svg`
3. Netlify will give you a public HTTPS URL. Send that link to anyone — it will work on mobile.

#### GitHub Pages (requires GitHub account)

1. Create a new GitHub repository (public)
2. Upload the same files above
3. In repo settings → **Pages** → set source to your branch/root
4. GitHub will give you a public URL to share

### Controls

- **Move**: Arrow keys or WASD
- **Pause/Resume**: Space
- **Restart**: R
- **Mobile**: Swipe on the board (tap to start)

