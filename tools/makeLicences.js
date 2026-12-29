// Collects the licence texts of the packages in the app. Run it after adding a package: npm run licences
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const readPackage = (folder) => JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));

const packagesByText = new Map();
for (const name of Object.keys(readPackage(root).dependencies).sort()) {
  const folder = path.join(root, 'node_modules', name);
  const { version, license } = readPackage(folder);
  const file = fs.readdirSync(folder).find((fileName) => /^licen[cs]e/i.test(fileName));
  // Some packages name their licence without including its text.
  const text = file ? fs.readFileSync(path.join(folder, file), 'utf8').trim() : `Licence: ${license}`;
  packagesByText.set(text, [...(packagesByText.get(text) ?? []), `${name} ${version}`]);
}
const licences = [...packagesByText].map(([text, packages]) => ({ packages, text }));
fs.writeFileSync(path.join(root, 'src/data/licences.json'), `${JSON.stringify(licences, null, 2)}\n`);
