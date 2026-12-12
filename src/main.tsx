import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LinkBase } from '@altterisk/game-hub';
import { LANG_BASE } from './i18n';
import App from './App';
import Home from './pages/Home';
import Characters from './pages/Characters';
import CharacterDetail from './pages/CharacterDetail';
import Equipment from './pages/Equipment';
import Gallery from './pages/Gallery';
import Viewer from './pages/Viewer';
import Changelog from './pages/Changelog';
import Story from './pages/Story';
import StoryDetail from './pages/StoryDetail';
import SubSkills from './pages/SubSkills';
import Charms from './pages/Charms';
import Stages from './pages/Stages';
import StageDetail from './pages/StageDetail';
import Beasts from './pages/Beasts';
import BeastDetail from './pages/BeastDetail';
import Exchange from './pages/Exchange';
import Events from './pages/Events';
import Enemies from './pages/Enemies';
import EnemyDetail from './pages/EnemyDetail';
import Weather from './pages/Weather';
import Gachas from './pages/Gachas';
import GachaDetail from './pages/GachaDetail';
import ShopDetail from './pages/ShopDetail';
import Source from './pages/Source';
import Missions from './pages/Missions';
import Buffs from './pages/Buffs';
import NotFound from './pages/NotFound';
import '@altterisk/game-hub/hub.css';
import '@altterisk/game-hub/fonts.css';
import '@altterisk/game-hub/base.css';
import '@altterisk/game-hub/ui.css';
import '@altterisk/game-hub/components.css';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename={LANG_BASE || undefined}>
      <LinkBase base={LANG_BASE}>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Home />} />
          <Route path="characters" element={<Characters />} />
          <Route path="characters/:id" element={<CharacterDetail />} />
          <Route path="equipment" element={<Equipment />} />
          <Route path="subskills" element={<SubSkills />} />
          <Route path="charms" element={<Charms />} />
          <Route path="stages" element={<Stages />} />
          <Route path="stages/:id" element={<StageDetail />} />
          <Route path="beasts" element={<Beasts />} />
          <Route path="beasts/:id" element={<BeastDetail />} />
          <Route path="exchange" element={<Exchange />} />
          <Route path="exchange/:id" element={<ShopDetail />} />
          <Route path="events" element={<Events />} />
          <Route path="enemies" element={<Enemies />} />
          <Route path="enemies/:id" element={<EnemyDetail />} />
          <Route path="weather" element={<Weather />} />
          <Route path="gachas" element={<Gachas />} />
          <Route path="gachas/:id" element={<GachaDetail />} />
          <Route path="missions" element={<Missions />} />
          <Route path="buffs" element={<Buffs />} />
          <Route path="get/:kind/:key" element={<Source />} />
          <Route path="gallery" element={<Gallery />} />
          <Route path="viewer" element={<Viewer />} />
          <Route path="changelog" element={<Changelog />} />
          <Route path="story" element={<Story />} />
          <Route path="story/:id" element={<StoryDetail />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      </LinkBase>
    </BrowserRouter>
  </React.StrictMode>,
);
