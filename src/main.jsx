import { createRoot } from 'react-dom/client';
import '@fontsource-variable/outfit';
import '@fontsource-variable/archivo';
import './styles/base.css';
import './systems/gamepad.js';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);
