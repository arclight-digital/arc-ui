import fs from 'node:fs';
import { generateMinimalCSS } from '../../shared/tokens.js';

fs.writeFileSync('packages/web-components/src/themes/minimal.css', generateMinimalCSS());
console.log('✓ themes/minimal.css generated');
