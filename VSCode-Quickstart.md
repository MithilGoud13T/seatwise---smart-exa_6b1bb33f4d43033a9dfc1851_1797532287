# SeatWise in VS Code

1. Extract the complete SeatWise-VSCode.zip file. In VS Code choose **File → Open Folder** and select the **SeatWise** folder with package.json and .vscode inside it.
2. Check that Node.js 22.13 or later and npm are installed. Open **Run and Debug** with Ctrl+Shift+D. Choose **SeatWise - Run and preview** and press **F5**.
3. Follow progress under **View → Debug Console**. The first run needs internet. It installs locked packages, compiles the React interface and starts a temporary MongoDB database. The demo uses fictional records and does not use your own MongoDB connection.
4. The integrated browser opens http://127.0.0.1:4000 once the server is ready. Search for **23CSE001** or choose **Sign in** and use the local sample role buttons. The Officer can open **Seat planner** to test the draft.
5. Stop the Node.js debug session with Shift+F5. The demo resets on restart. For permanent storage, see the README.

If the integrated browser is unavailable, stop the Node.js session. Select **SeatWise - Run in default browser** and press F5. If the server is already running, open http://127.0.0.1:4000 directly instead.

For a terminal-only launch, open **Terminal → New Terminal**. Choose **Command Prompt** on Windows. Run `npm ci`, then `npm run demo`. Do not run two copies on the same port. Opening client/index.html directly skips the API and database.

The full installation and test instructions are in README.md. The two additional setup files are .vscode/launch.json and .vscode/start-demo.mjs.
