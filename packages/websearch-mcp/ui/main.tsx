import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@radix-ui/themes/styles.css';
import './styles.css';
import { App } from './App';

const host = document.getElementById('app');
if (!host) throw new Error('Settings page host is missing.');
createRoot(host).render(<App />);
