Chat Studio
Offline WhatsApp-style conversation simulator

GET STARTED
1. Extract the entire ZIP into a folder.
2. Open index.html in a recent version of Chrome. If you prefer a single file,
   open Chat-Studio.html instead. It contains all the styles, pictures and scripts.
3. Use Clear chat above the editor or in either phone's three-dot menu to remove all messages.
   This keeps the profiles, backgrounds, date and times. Undo is available briefly after clearing.
4. Pick a chat date. Click the clock beside each person to set their time.
5. Type under Sender or Receiver and press Send. Both views update immediately.

No account, installation, internet access or Java runtime is needed.

SCREENSHOT SIZE AND PHONE STATUS
• Choose Screen settings at the top to go to the controls below the two previews.
• Enter your width and height in pixels and click Apply size. The arrows swap the dimensions.
  You can also pick a preset such as 1080 × 1920, 1080 × 2400 or 1440 × 3200.
  Both screens resize together and each Save screenshot button shows the output resolution.
  Keep each dimension at or below 8192 pixels and the image within 33,554,432 pixels overall.
• The top bar uses the device's local clock by default. Edit Phone time to freeze it at
  a chosen time. Turn Live time back on to follow the clock. This leaves message times alone.
• The Wi-Fi 6 and signal icons are simulated. Uncheck Camera cutout to hide the center lens.
• Your size, manual clock and camera choices are included in saved projects. Earlier project
  files open with the default 1080 × 1920 size and live time.

BATTERY PERCENTAGE
Click the battery on either phone or scroll to Battery percentage below
the previews. Type a number from 0 to 100, use the slider or press − and +.
Both phones and their PNGs update immediately. Your choice is saved with
the project. Auto drain is optional. It starts at 67% and drops one point
every five minutes until 54%. Any manual change turns it off.

PUBLISHING
Upload the contents of the extracted folder together, including index.html,
js, css and assets. Alternatively, use just the standalone HTML as your
web page. Both versions include the editable battery and footer. If you
are replacing an existing site, save a project backup first. Settings
and conversations are stored per browser and page address.

WORKING WITH MESSAGES
• Enter sends. Shift + Enter inserts a line break. The message bar inside each phone also works.
• Use the smile or photo icon for emoji or an image. Drag and zoom to frame a photo before sending.
• Each message keeps the selected date and time. Messages stay in the order you send them.
  A new date label appears whenever the date changes.
• Click a bubble in either view to edit the text, author, timestamp or simulated check marks.
  You can also delete it. Choose Undo immediately after deleting to bring it back.
• One gray check means sent. Two gray checks mean delivered. Two blue checks mean read.
  Both screens always show the conversation. Check marks are for illustration.
• Click the date to set it for future messages. Use Today on desktop to choose the current day.
• Each screen scrolls separately. When viewing older messages, the down arrows take you
  to the latest one. Use the tabs to switch previews on smaller screens.

PROFILES AND BACKGROUNDS
• Click a profile photo or name. Change the display name and status, or leave the status blank.
  Choose Upload photo and drag or zoom inside the circle. Click Use photo, then Save profile.
  The sender's screen displays the receiver's profile and vice versa.
• Background changes one view at a time. The two supplied images are in assets/black.png
  and assets/cream.png. Choose either, use Plain or upload a custom photo. Choose the light
  or dark theme separately. On small screens the picture button is beside Save screenshot.

SAVE AND CONTINUE
• Scroll to the desired part of the conversation. Save screenshot downloads a PNG at your
  chosen size. It includes the phone status bar, contact header, visible messages and typing bar.
  The editor, size controls, scrollbar and jump button stay out of the image.
• This browser automatically saves edits and sent messages locally when storage is available.
  Keep a separate backup before moving the folder, clearing browser data or using another browser.
  Unsent drafts are temporary. The app keeps one active project per browser and file location.
  Use a project file to transfer your work between index.html and the single-file version.
• Project → Save project file downloads a JSON copy of the full conversation, profiles, photos
  and settings. Project → Open project file restores a copy. Treat the file as private.
• New chat resets both profiles and backgrounds. Restore example loads the original sample.
  Save a copy of the current project before replacing it.

SCOPE
This is an independent educational mockup. Nothing is sent to WhatsApp or to another person.
Calls, microphone and presence indicators are illustrative. Images are stored locally.
The fictional starter photos are replaceable. The prompts are in assets/photo-notes.txt.
The Lucide icon license is in assets/lucide-license.txt.

OPTIONAL JAVA LAUNCHER
With JDK 11 or newer, open a terminal in the folder containing index.html and run

    java ChatStudio.java

This serves the static files on this computer only and opens your default browser when
supported. You can also open the local address printed in the terminal. Press Ctrl+C to stop.
The local server uses different browser storage from opening index.html directly. Use a project
file to move work between the two.

SOURCE GUIDE
index.html        Page layout and entry point
css/              Styles for the studio, phone screens, dialogs and crop editor
js/app.js         UI events and sending messages
js/settings.js    Custom dimensions, status icons, clock and simulated battery
js/chat.js        Example, profiles, screen rendering and independent scrolling
js/dialogs.js     Profile, background, message and emoji dialogs
js/crop.js        Pan, zoom and image cropping
js/storage.js     IndexedDB, local backup and project-file validation
js/capture.js     Export of the visible phone to PNG
assets/           Original wallpapers, sample photographs, mark, icons license and offline data
ChatStudio.java   Optional loopback server

The browser reads assets/embedded.js so local images and styles can be exported without any server.
If you edit css/screen.css or replace the packaged images in source, regenerate that cache
from this folder with Node.js using the following command. Normal users can change photos
and backgrounds inside the app without this step.

    node tools/embed.cjs
