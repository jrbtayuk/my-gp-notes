// Some Capacitor plugins still reference proguard-android.txt, which newer Android Gradle Plugin versions reject.
// Runs after npm install and swaps it for proguard-android-optimize.txt.
const fs = require('fs');
const path = require('path');
const roots = ['node_modules/@capacitor', 'node_modules/@capacitor-community'];
for (const root of roots) {
  if (!fs.existsSync(root)) continue;
  for (const pkg of fs.readdirSync(root)) {
    const f = path.join(root, pkg, 'android', 'build.gradle');
    if (!fs.existsSync(f)) continue;
    const s = fs.readFileSync(f, 'utf8');
    if (s.includes("proguard-android.txt")) {
      fs.writeFileSync(f, s.split("proguard-android.txt").join("proguard-android-optimize.txt"));
      console.log('fix-plugins: patched', f);
    }
  }
}
