import { createRoot } from 'react-dom/client';
import '@fontsource-variable/bodoni-moda';
import '@fontsource-variable/plus-jakarta-sans';
import './styles/base.css';
import './systems/gamepad.js';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);
