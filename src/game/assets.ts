// Central map of all generated photorealistic assets in /src/assets/images/
export const GAME_ASSETS = {
  // Office
  officeMain: '/src/assets/images/office_main_1798399253314.jpg',

  // Empty Room Backdrops
  showStageWide: '/src/assets/images/show_stage_wide_1798399256941.jpg',
  camDiningHall: '/src/assets/images/cam_dining_hall_1798399645308.jpg',
  camWestHall: '/src/assets/images/cam_west_hall_1798399646248.jpg',
  camEastHall: '/src/assets/images/cam_east_hall_1798399648094.jpg',
  camPirateCove: '/src/assets/images/cam_pirate_cove_1798399647347.jpg',
  camPartsService: '/src/assets/images/cam_parts_service_1798399648008.jpg',
  camHallCorner: '/src/assets/images/cam_hall_corner_1798399649956.jpg',
  camRestrooms: '/src/assets/images/cam_restrooms_1798411312599.jpg',
  camSupplyCloset: '/src/assets/images/cam_supply_closet_clean_1798558352854.jpg',
  camEastCorner: '/src/assets/images/cam_east_corner_1798411314648.jpg',

  // Full 3D Integrated Camera Frames (Animatronics physically lit & shadowed in-scene!)
  sceneStageTrio: '/src/assets/images/stage_trio_v4_1798412906174.jpg',
  stageNoPip: '/src/assets/images/stage_no_pip_v4_1798412903931.jpg',
  stageNoMarga: '/src/assets/images/stage_no_marga_v4_1798412905362.jpg',
  stageOnlyBruno: '/src/assets/images/stage_only_bruno_1798401330634.jpg',
  stageNoBruno: '/src/assets/images/stage_no_bruno_v5_1798412905677.jpg',
  stageEmpty: '/src/assets/images/stage_empty_1798401333005.jpg',
  sceneDiningPip: '/src/assets/images/scene_dining_pip_v5_1798412906573.jpg',
  sceneDiningMarga: '/src/assets/images/scene_dining_marga_v4_1798412922923.jpg',
  sceneDiningBruno: '/src/assets/images/scene_dining_bruno_1798558357286.jpg',
  sceneCoveRocco: '/src/assets/images/scene_cove_rocco_1798400613784.jpg',
  sceneSupplyPip: '/src/assets/images/scene_supply_pip_1798558387447.jpg',
  scenePartsPip: '/src/assets/images/scene_parts_pip_1798558354907.jpg',
  sceneRestroomsMarga: '/src/assets/images/scene_restrooms_marga_1798558358010.jpg',
  sceneRestroomsBruno: '/src/assets/images/scene_restrooms_bruno_1798558356485.jpg',
  sceneWestHallPip: '/src/assets/images/scene_west_hall_pip_v4_1798412906086.jpg',
  sceneWestCornerPip: '/src/assets/images/scene_west_corner_pip_1798558387903.jpg',
  roccoRunFar: '/src/assets/images/rocco_run_far_1798560286085.jpg',
  roccoRunMidStep: '/src/assets/images/rocco_run_mid_step_1798560313943.jpg',
  sceneWestRoccoSprint: '/src/assets/images/scene_west_rocco_sprint_1798411320939.jpg',
  roccoRunMidAlt: '/src/assets/images/rocco_run_mid_alt_1798560289409.jpg',
  roccoRunClose: '/src/assets/images/rocco_run_close_1798560289972.jpg',
  sceneEastHallMarga: '/src/assets/images/scene_east_hall_marga_v4_1798412923151.jpg',
  sceneEastHallBruno: '/src/assets/images/scene_east_hall_bruno_1798558360096.jpg',
  sceneEastCornerMarga: '/src/assets/images/scene_east_corner_marga_1798558387883.jpg',
  sceneCornerBruno: '/src/assets/images/scene_east_corner_bruno_1798558592108.jpg',
  sceneOfficeGoldenBruno: '/src/assets/images/scene_office_golden_bruno_1798411319769.jpg',
  jumpscareBruno: '/src/assets/images/jumpscare_bruno_1798559635494.jpg',
  jumpscarePip: '/src/assets/images/jumpscare_pip_1798559585087.jpg',
  jumpscareMarga: '/src/assets/images/jumpscare_marga_1798559583734.jpg',
  jumpscareRocco: '/src/assets/images/jumpscare_rocco_1798559585813.jpg',
  jumpscareGoldenBruno: '/src/assets/images/jumpscare_golden_bruno_1798411316999.jpg',

  // Character Portraits (Title Screen, Doorways, Jumpscares, Custom Night)
  bruno: '/src/assets/images/animatronic_bruno_1798399252554.jpg',
  pip: '/src/assets/images/animatronic_pip_v4_1798412882614.jpg',
  marga: '/src/assets/images/animatronic_marga_v4_1798412882716.jpg',
  rocco: '/src/assets/images/animatronic_rocco_1798399257798.jpg',
} as const;

// Strong references keep decoded bitmaps warm in browser memory for 0ms camera switches
const preloadedImages: HTMLImageElement[] = [];
let assetsPreloaded = false;

export function preloadGameAssets(): void {
  if (assetsPreloaded || typeof window === 'undefined') return;
  assetsPreloaded = true;
  const urls = Array.from(new Set(Object.values(GAME_ASSETS)));
  for (const url of urls) {
    const img = new Image();
    img.decoding = 'sync';
    img.referrerPolicy = 'no-referrer';
    img.src = url;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {
        // ignore transient decode warnings for offscreen images
      });
    }
    preloadedImages.push(img);
  }
}

