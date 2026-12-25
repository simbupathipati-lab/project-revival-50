// Detective artwork: scene backdrops and suspect portraits, served from the asset CDN.
import pArchivist from '@/assets/detective/p-archivist.asset.json';
import pAssistant from '@/assets/detective/p-assistant.asset.json';
import pCaretaker from '@/assets/detective/p-caretaker.asset.json';
import pCleaner from '@/assets/detective/p-cleaner.asset.json';
import pCourier from '@/assets/detective/p-courier.asset.json';
import pDriver from '@/assets/detective/p-driver.asset.json';
import pGuard from '@/assets/detective/p-guard.asset.json';
import pInspector from '@/assets/detective/p-inspector.asset.json';
import pProfessor from '@/assets/detective/p-professor.asset.json';
import pPromoter from '@/assets/detective/p-promoter.asset.json';
import pSinger from '@/assets/detective/p-singer.asset.json';
import pTechnician from '@/assets/detective/p-technician.asset.json';
import sceneArchive from '@/assets/detective/scene-archive.asset.json';
import sceneCorridor from '@/assets/detective/scene-corridor.asset.json';
import sceneGallery from '@/assets/detective/scene-gallery.asset.json';
import sceneHarbour from '@/assets/detective/scene-harbour.asset.json';
import sceneHotel from '@/assets/detective/scene-hotel.asset.json';
import sceneLab from '@/assets/detective/scene-lab.asset.json';
import sceneLoading from '@/assets/detective/scene-loading.asset.json';
import sceneMuseum from '@/assets/detective/scene-museum.asset.json';
import sceneObservatory from '@/assets/detective/scene-observatory.asset.json';
import sceneSecurity from '@/assets/detective/scene-security.asset.json';
import sceneTheatre from '@/assets/detective/scene-theatre.asset.json';
import sceneVault from '@/assets/detective/scene-vault.asset.json';
import sceneWorkshop from '@/assets/detective/scene-workshop.asset.json';
export const sceneArt = {
  archive: sceneArchive.url,
  corridor: sceneCorridor.url,
  gallery: sceneGallery.url,
  harbour: sceneHarbour.url,
  hotel: sceneHotel.url,
  lab: sceneLab.url,
  loading: sceneLoading.url,
  museum: sceneMuseum.url,
  observatory: sceneObservatory.url,
  security: sceneSecurity.url,
  theatre: sceneTheatre.url,
  vault: sceneVault.url,
  workshop: sceneWorkshop.url,
} as const;
export const portraitArt = {
  archivist: pArchivist.url,
  assistant: pAssistant.url,
  caretaker: pCaretaker.url,
  cleaner: pCleaner.url,
  courier: pCourier.url,
  driver: pDriver.url,
  guard: pGuard.url,
  inspector: pInspector.url,
  professor: pProfessor.url,
  promoter: pPromoter.url,
  singer: pSinger.url,
  technician: pTechnician.url,
} as const;
export type SceneKey = keyof typeof sceneArt;
export type PortraitKey = keyof typeof portraitArt;
