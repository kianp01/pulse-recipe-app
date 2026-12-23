import { useEffect, useState } from 'react';
import { AppHeader, TabBar } from './components/AppChrome.jsx';
import TimerTray from './components/TimerTray.jsx';
import Toast from './components/Toast.jsx';
import { useTheme } from './lib/hooks.js';
import { loadFeed } from './lib/recipes.js';
import { matchRoute, usePathname } from './lib/router.js';
import CookMode from './views/CookMode.jsx';
import Generating from './views/Generating.jsx';
import Groceries from './views/Groceries.jsx';
import Home from './views/Home.jsx';
import NotFound from './views/NotFound.jsx';
import RecipeView from './views/RecipeView.jsx';
import Saved from './views/Saved.jsx';
import SettingsSheet from './views/SettingsSheet.jsx';

export default function App() {
  const route = matchRoute(usePathname());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const openSettings = () => setSettingsOpen(true);
  useTheme();

  useEffect(() => {
    loadFeed();
  }, []);

  const cooking = route.name === 'cook';

  let view;
  switch (route.name) {
    case 'home':
      view = <Home onOpenSettings={openSettings} />;
      break;
    case 'new':
      view = <Generating />;
      break;
    case 'recipe':
      view = <RecipeView id={route.id} key={route.id} />;
      break;
    case 'cook':
      view = <CookMode id={route.id} key={route.id} />;
      break;
    case 'saved':
      view = <Saved />;
      break;
    case 'list':
      view = <Groceries />;
      break;
    default:
      view = <NotFound />;
  }

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      {!cooking && <AppHeader route={route} onOpenSettings={openSettings} />}
      <main id="main">{view}</main>
      {!cooking && <TabBar route={route} />}
      <TimerTray cooking={cooking} />
      <Toast />
      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
    </>
  );
}
