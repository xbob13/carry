import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Routes, Route } from 'react-router-dom';
import './index.css';
import AppShell from './components/AppShell.jsx';
import { EngineProvider } from './lib/engine.jsx';
import Story from './pages/Story.jsx';
import Warnings from './pages/Warnings.jsx';
import Trace from './pages/Trace.jsx';
import Gate from './pages/Gate.jsx';
import Cases from './pages/Cases.jsx';
import Memory from './pages/Memory.jsx';
import About from './pages/About.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <EngineProvider>
      <HashRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Story />} />
            <Route path="warnings" element={<Warnings />} />
            <Route path="trace" element={<Trace />} />
            <Route path="gate" element={<Gate />} />
            <Route path="cases" element={<Cases />} />
            <Route path="memory" element={<Memory />} />
            <Route path="about" element={<About />} />
          </Route>
        </Routes>
      </HashRouter>
    </EngineProvider>
  </React.StrictMode>,
);
