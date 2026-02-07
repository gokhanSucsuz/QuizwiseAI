
import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import CreateSet from './pages/CreateSet';
import StudyView from './pages/StudyView';
import Statistics from './pages/Statistics';

export type ThemeType = 'dark' | 'light';

const App: React.FC = () => {
  const [theme, setTheme] = useState<ThemeType>(() => {
    // Varsayılan tema artık 'light'
    return (localStorage.getItem('quizwise_theme') as ThemeType) || 'light';
  });

  useEffect(() => {
    localStorage.setItem('quizwise_theme', theme);
    document.body.className = `theme-${theme}`;
  }, [theme]);

  return (
    <Router>
      <div className={`min-h-screen transition-colors duration-300`}>
        <Navbar currentTheme={theme} onThemeChange={setTheme} />
        <main className="relative z-10">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/create" element={<CreateSet />} />
            <Route path="/edit/:id" element={<CreateSet />} />
            <Route path="/set/:id" element={<StudyView />} />
            <Route path="/stats" element={<Statistics />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
};

export default App;
