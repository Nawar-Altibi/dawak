import '@fontsource-variable/readex-pro/index.css';
import '@fontsource-variable/alexandria/index.css';
import './styles/palettes.css';
import './styles/base.css';
import './styles/app.css';
import './styles/desk.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startCloud } from './account';
import { App } from './app';
import { onPhone } from './native';
import { keepReminding } from './remind';
import { keepFresh } from './update';

// Ask the browser not to clear the medicines when disk space runs low.
void navigator.storage?.persist?.();

startCloud();
keepReminding();
if (!onPhone) keepFresh();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
