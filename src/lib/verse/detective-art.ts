// Detective artwork: scene backdrops and suspect portraits, served from public/artwork so they load on any host.
const pArchivist={url:'/artwork/detective/akhil-case-p-archivist.jpg'};
const pAssistant={url:'/artwork/detective/akhil-case-p-assistant.jpg'};
const pCaretaker={url:'/artwork/detective/akhil-case-p-caretaker.jpg'};
const pCleaner={url:'/artwork/detective/akhil-case-p-cleaner.jpg'};
const pCourier={url:'/artwork/detective/akhil-case-p-courier.jpg'};
const pDriver={url:'/artwork/detective/akhil-case-p-driver.jpg'};
const pGuard={url:'/artwork/detective/akhil-case-p-guard.jpg'};
const pInspector={url:'/artwork/detective/akhil-case-p-inspector.jpg'};
const pProfessor={url:'/artwork/detective/akhil-case-p-professor.jpg'};
const pPromoter={url:'/artwork/detective/akhil-case-p-promoter.jpg'};
const pSinger={url:'/artwork/detective/akhil-case-p-singer.jpg'};
const pTechnician={url:'/artwork/detective/akhil-case-p-technician.jpg'};
const sceneArchive={url:'/artwork/detective/akhil-case-scene-archive.jpg'};
const sceneCorridor={url:'/artwork/detective/akhil-case-scene-corridor.jpg'};
const sceneGallery={url:'/artwork/detective/akhil-case-scene-gallery.jpg'};
const sceneHarbour={url:'/artwork/detective/akhil-case-scene-harbour.jpg'};
const sceneHotel={url:'/artwork/detective/akhil-case-scene-hotel.jpg'};
const sceneLab={url:'/artwork/detective/akhil-case-scene-lab.jpg'};
const sceneLoading={url:'/artwork/detective/akhil-case-scene-loading.jpg'};
const sceneMuseum={url:'/artwork/detective/akhil-case-scene-museum.jpg'};
const sceneObservatory={url:'/artwork/detective/akhil-case-scene-observatory.jpg'};
const sceneSecurity={url:'/artwork/detective/akhil-case-scene-security.jpg'};
const sceneTheatre={url:'/artwork/detective/akhil-case-scene-theatre.jpg'};
const sceneVault={url:'/artwork/detective/akhil-case-scene-vault.jpg'};
const sceneWorkshop={url:'/artwork/detective/akhil-case-scene-workshop.jpg'};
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
