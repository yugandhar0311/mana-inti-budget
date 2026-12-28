import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

const style = document.createElement('style');
style.textContent = `
  @import url('https://cdn.tailwindcss.com');
  body {
    font-family: 'Noto Sans Telugu', system-ui, -apple-system, sans-serif;
    margin: 0;
    background: #f8fafc;
  }
`;
document.head.appendChild(style);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
