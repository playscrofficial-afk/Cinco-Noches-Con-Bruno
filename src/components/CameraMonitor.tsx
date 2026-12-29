import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { GAME_ASSETS } from '../game/assets';
import { CAMERAS, CAMERA_MAP, CameraId, LocationId } from '../game/types';
import { StaticNoiseCanvas } from './StaticNoiseCanvas';

const ROCCO_SPRINT_FRAMES = [
  { src: GAME_ASSETS.roccoRunFar, endMs: 380 },
  { src: GAME_ASSETS.roccoRunMidStep, endMs: 760 },
  { src: GAME_ASSETS.sceneWestRoccoSprint, endMs: 1180 },
  { src: GAME_ASSETS.roccoRunMidAlt, endMs: 1620 },
  { src: GAME_ASSETS.roccoRunClose, endMs: 2400 },
] as const;

interface CameraMonitorProps {
  activeCam: CameraId;
  onSelectCam: (cam: CameraId) => void;
  brunoLoc: LocationId;
  pipLoc: LocationId;
  margaLoc: LocationId;
  roccoStage: number; // 0 = closed, 1 = peeking, 2 = leaning, 3 = gone
  roccoSprinting: boolean;
  roccoSprintStartedAt: number | null;
  goldenPoster: boolean;
  interferenceBurst: boolean;
  partnerCam?: CameraId | null;
  partnerTag?: string;
}

/**
 * Authentic FNaF 1 style pre-rendered 3D CCTV monitor.
 * Every animatronic on cameras uses full 3D ray-traced composite frames
 * where characters physically stand inside the room casting real shadows.
 */
export function CameraMonitor({
  activeCam,
  onSelectCam,
  brunoLoc,
  pipLoc,
  margaLoc,
  roccoStage,
  roccoSprinting,
  roccoSprintStartedAt,
  goldenPoster,
  interferenceBurst,
  partnerCam = null,
  partnerTag = 'J2',
}: CameraMonitorProps) {
  const camInfo = CAMERA_MAP[activeCam];
  const [roccoFrameIdx, setRoccoFrameIdx] = useState(0);

  // Sync Rocco's 5 running stride frames directly to sprint start timestamp
  useEffect(() => {
    if (!roccoSprinting || roccoSprintStartedAt === null) {
      setRoccoFrameIdx(0);
      return;
    }

    let rafId = 0;
    const tick = () => {
      const elapsed = Math.max(0, Date.now() - roccoSprintStartedAt);
      let nextIdx = ROCCO_SPRINT_FRAMES.length - 1;
      for (let i = 0; i < ROCCO_SPRINT_FRAMES.length; i++) {
        if (elapsed < ROCCO_SPRINT_FRAMES[i].endMs) {
          nextIdx = i;
          break;
        }
      }
      setRoccoFrameIdx((prev) => (prev === nextIdx ? prev : nextIdx));
      if (elapsed < 2450) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    tick();
    return () => window.cancelAnimationFrame(rafId);
  }, [roccoSprinting, roccoSprintStartedAt]);

  const brunoHere = brunoLoc === activeCam;
  const pipHere = pipLoc === activeCam;
  const margaHere = margaLoc === activeCam;

  const renderCameraFrame = () => {
    switch (activeCam) {
      /* ================= CAM 1A: SHOW STAGE ================= */
      case '1A': {
        // Real FNaF 1 style: every combination uses its own full 3D ray-traced render
        let stageSrc: string = GAME_ASSETS.stageEmpty;
        let stageAlt = 'Escenario Principal vacío';

        if (pipHere && brunoHere && margaHere) {
          stageSrc = GAME_ASSETS.sceneStageTrio;
          stageAlt = 'Escenario Principal con Pip, Bruno y Marga';
        } else if (!pipHere && brunoHere && margaHere) {
          stageSrc = GAME_ASSETS.stageNoPip;
          stageAlt = 'Escenario Principal con Bruno y Marga';
        } else if (pipHere && brunoHere && !margaHere) {
          stageSrc = GAME_ASSETS.stageNoMarga;
          stageAlt = 'Escenario Principal con Pip y Bruno';
        } else if (!pipHere && brunoHere && !margaHere) {
          stageSrc = GAME_ASSETS.stageOnlyBruno;
          stageAlt = 'Escenario Principal con Bruno solo';
        } else if (pipHere && !brunoHere && margaHere) {
          stageSrc = GAME_ASSETS.stageNoBruno;
          stageAlt = 'Escenario Principal con Pip y Marga';
        } else if (pipHere || margaHere) {
          // Rare fallback if Bruno ever leaves before both companions
          stageSrc = GAME_ASSETS.stageNoBruno;
          stageAlt = 'Escenario Principal parcialmente vacío';
        }

        return (
          <img
            key={`1A-${stageSrc}`}
            src={stageSrc}
            alt={stageAlt}
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover object-center"
          />
        );
      }

      /* ================= CAM 1B: DINING AREA ================= */
      case '1B': {
        if (pipHere) {
          return (
            <img
              key="1B-pip"
              src={GAME_ASSETS.sceneDiningPip}
              alt="Pip en el Comedor"
              decoding="sync"
              loading="eager"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover object-center"
            />
          );
        }
        if (margaHere) {
          return (
            <img
              key="1B-marga"
              src={GAME_ASSETS.sceneDiningMarga}
              alt="Marga en el Comedor"
              decoding="sync"
              loading="eager"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover object-center"
            />
          );
        }
        if (brunoHere) {
          return (
            <img
              key="1B-bruno"
              src={GAME_ASSETS.sceneDiningBruno}
              alt="Bruno oculto en el Comedor"
              decoding="sync"
              loading="eager"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover object-center"
            />
          );
        }
        return (
          <img
            key="1B-empty"
            src={GAME_ASSETS.camDiningHall}
            alt="Comedor vacío"
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover object-center"
          />
        );
      }

      /* ================= CAM 1C: PIRATE COVE / CUEVA DEL PANTANO ================= */
      case '1C': {
        const isGone = roccoStage >= 3;
        return (
          <div className="relative w-full h-full flex items-center justify-center bg-black overflow-hidden">
            {/* Pixel-locked 16:9 stage so easel text & curtains match wood frame at every screen size */}
            <div
              className="relative shrink-0"
              style={{
                width: 'max(100%, calc(100dvh * 16 / 9))',
                aspectRatio: '16 / 9',
              }}
            >
              <img
                key="1C-cove"
                src={GAME_ASSETS.sceneCoveRocco}
                alt="Cueva del Pantano"
                decoding="sync"
                loading="eager"
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-full object-fill"
              />

              {/* Stage 3 (gone): blackout empty doorway behind the open curtains */}
              {isGone && (
                <div
                  aria-hidden="true"
                  className="absolute top-[21%] bottom-[22.5%] left-[41.5%] right-[40%] bg-[radial-gradient(ellipse_at_50%_55%,rgba(2,2,3,1)_58%,rgba(4,4,6,0.95)_76%,transparent_96%)]"
                />
              )}

              {/* Stage 0 (closed): heavy crimson velvet curtains drawn strictly across the stage gap */}
              {roccoStage === 0 && (
                <>
                  <div
                    aria-hidden="true"
                    className="absolute top-[21%] bottom-[22.5%] left-[41.5%] w-[9.6%] bg-gradient-to-r from-[#21070d] via-[#451420] to-[#170408] shadow-[10px_0_24px_rgba(0,0,0,0.92)]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, rgba(0,0,0,0.42) 0px, transparent 12px, rgba(0,0,0,0.32) 26px)',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute top-[21%] bottom-[22.5%] left-[50.8%] w-[9.2%] bg-gradient-to-l from-[#21070d] via-[#451420] to-[#170408] shadow-[-10px_0_24px_rgba(0,0,0,0.92)]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, rgba(0,0,0,0.42) 0px, transparent 12px, rgba(0,0,0,0.32) 26px)',
                    }}
                  />
                </>
              )}

              {/* Stage 1 (peeking): curtains narrowed around Rocco's glowing amber eye */}
              {roccoStage === 1 && (
                <>
                  <div
                    aria-hidden="true"
                    className="absolute top-[21%] bottom-[22.5%] left-[41.5%] w-[7%] bg-gradient-to-r from-[#21070d] via-[#451420] to-[#170408] shadow-[10px_0_22px_rgba(0,0,0,0.9)]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, rgba(0,0,0,0.4) 0px, transparent 12px, rgba(0,0,0,0.3) 26px)',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute top-[21%] bottom-[22.5%] left-[52.8%] w-[7.2%] bg-gradient-to-l from-[#21070d] via-[#451420] to-[#170408] shadow-[-10px_0_22px_rgba(0,0,0,0.9)]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, rgba(0,0,0,0.4) 0px, transparent 12px, rgba(0,0,0,0.3) 26px)',
                    }}
                  />
                </>
              )}

              {/* Weathered chalky text painted directly onto the dark wooden easel board */}
              <div
                className="absolute flex flex-col items-center justify-center text-center pointer-events-none select-none z-10"
                style={{
                  left: '18.9%',
                  top: '51%',
                  width: '12.6%',
                  height: '20.5%',
                  transform: 'perspective(380px) rotateY(22deg) rotate(-10deg) skewX(-5deg)',
                }}
              >
                <p
                  className={`font-crt font-bold leading-[0.95] text-[#ede5d2]/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                    isGone ? 'text-[clamp(14px,2.1vw,32px)]' : 'text-[clamp(12px,1.75vw,26px)]'
                  }`}
                >
                  {isGone ? '¡SOY YO!' : '¡LO SIENTO!'}
                </p>
                {!isGone && (
                  <p className="font-crt text-[clamp(9px,1.2vw,18px)] leading-[1.05] tracking-wide text-[#dfd5bf]/75 mt-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                    FUERA DE
                    <br />
                    SERVICIO
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      }

      /* ================= CAM 2A: WEST HALLWAY ================= */
      case '2A': {
        if (roccoSprinting) {
          const isClose = roccoFrameIdx >= 3;
          const activeSprintSrc = ROCCO_SPRINT_FRAMES[roccoFrameIdx].src;
          return (
            <div className="relative w-full h-full overflow-hidden bg-black animate-rocco-cam-shake">
              <div className="relative w-full h-full animate-rocco-sprint-zoom">
                {/* Stacked zero-flicker pre-decoded frames switched instantaneously by opacity */}
                {ROCCO_SPRINT_FRAMES.map((frame, idx) => (
                  <img
                    key={`2A-rocco-${idx}`}
                    src={frame.src}
                    alt={idx === roccoFrameIdx ? 'Pasillo Oeste - ¡Rocco corriendo hacia la oficina!' : ''}
                    aria-hidden={idx !== roccoFrameIdx}
                    decoding="sync"
                    loading="eager"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className={`absolute inset-0 w-full h-full object-cover object-center ${
                      idx === roccoFrameIdx ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                    style={{
                      filter:
                        idx >= 4
                          ? 'contrast(1.34) brightness(1.16) saturate(1.18)'
                          : idx >= 3
                            ? 'contrast(1.22) brightness(1.1)'
                            : 'contrast(1.12) brightness(1.04)',
                    }}
                  />
                ))}

                {/* Chromatic ghost slice on close charge for intense speed & lens distortion */}
                {isClose && (
                  <img
                    src={activeSprintSrc}
                    alt=""
                    aria-hidden="true"
                    decoding="sync"
                    loading="eager"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="absolute inset-0 w-full h-full object-cover object-center mix-blend-screen opacity-35 pointer-events-none animate-rocco-tear"
                    style={{
                      filter: 'sepia(1) saturate(3) hue-rotate(-32deg) brightness(1.25)',
                    }}
                  />
                )}
              </div>

              {/* Overhead buzzing fluorescent corridor strobe */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none animate-rocco-strobe mix-blend-screen"
                style={{
                  background:
                    'radial-gradient(ellipse 65% 45% at 50% 8%, rgba(255,248,220,0.85), rgba(0,0,0,0) 70%)',
                }}
              />

              {/* Subtle escalating danger tunnel vignette */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: isClose
                    ? 'radial-gradient(ellipse at center, transparent 42%, rgba(90,10,5,0.48) 100%)'
                    : 'radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,0.5) 100%)',
                }}
              />
            </div>
          );
        }
        return (
          <img
            key={pipHere ? '2A-pip' : '2A-empty'}
            src={pipHere ? GAME_ASSETS.sceneWestHallPip : GAME_ASSETS.camWestHall}
            alt="Pasillo Oeste"
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover object-center"
          />
        );
      }

      /* ================= CAM 2B: WEST HALL CORNER ================= */
      case '2B': {
        return (
          <div className="relative w-full h-full">
            <img
              key={pipHere ? '2B-pip' : '2B-empty'}
              src={pipHere ? GAME_ASSETS.sceneWestCornerPip : GAME_ASSETS.camHallCorner}
              alt={pipHere ? 'Pip cerca de la puerta izquierda' : 'Esquina Oeste'}
              decoding="sync"
              loading="eager"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover object-center"
            />
            {/* Iconic West Corner Poster stays mounted on the left wall even when Pip arrives */}
            <div
              className={`absolute left-[11%] top-[20%] w-[18%] max-w-[190px] aspect-[3/4] border-2 p-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.92)] -rotate-1 flex flex-col items-center justify-center ${
                goldenPoster
                  ? 'bg-[#090806] border-[#a8893a] shadow-[0_0_28px_rgba(220,175,65,0.45)]'
                  : 'bg-[#161412] border-[#4d463c]'
              }`}
            >
              <img
                src={goldenPoster ? GAME_ASSETS.jumpscareGoldenBruno : GAME_ASSETS.bruno}
                alt={goldenPoster ? 'Póster de Bruno Dorado' : 'Póster de Bruno'}
                decoding="sync"
                loading="eager"
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-[85%] object-cover object-top"
                style={{
                  filter: goldenPoster
                    ? 'contrast(1.35) brightness(1.12)'
                    : 'grayscale(0.55) contrast(1.12)',
                }}
              />
              <span
                className={`font-crt text-[10px] sm:text-lg tracking-wider sm:tracking-widest leading-none mt-0.5 ${
                  goldenPoster ? 'text-amber-200 animate-light-flicker' : 'text-neutral-200'
                }`}
              >
                {goldenPoster ? '¡SOY YO!' : 'CELEBRA'}
              </span>
            </div>
          </div>
        );
      }

      /* ================= CAM 3: SUPPLY CLOSET ================= */
      case '3':
        return (
          <img
            key={pipHere ? '3-pip' : '3-empty'}
            src={pipHere ? GAME_ASSETS.sceneSupplyPip : GAME_ASSETS.camSupplyCloset}
            alt={pipHere ? 'Pip escondido en el Cuarto de Suministros' : 'Cuarto de Suministros'}
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover object-center"
          />
        );

      /* ================= CAM 4A: EAST HALLWAY ================= */
      case '4A': {
        if (margaHere) {
          return (
            <img
              key="4A-marga"
              src={GAME_ASSETS.sceneEastHallMarga}
              alt="Marga en el Pasillo Este"
              decoding="sync"
              loading="eager"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover object-center"
            />
          );
        }
        if (brunoHere) {
          return (
            <img
              key="4A-bruno"
              src={GAME_ASSETS.sceneEastHallBruno}
              alt="Bruno en el Pasillo Este"
              decoding="sync"
              loading="eager"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover object-center"
            />
          );
        }
        return (
          <img
            key="4A-empty"
            src={GAME_ASSETS.camEastHall}
            alt="Pasillo Este"
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover object-center"
          />
        );
      }

      /* ================= CAM 4B: EAST HALL CORNER ================= */
      case '4B': {
        if (brunoHere) {
          return (
            <img
              key="4B-bruno"
              src={GAME_ASSETS.sceneCornerBruno}
              alt="Bruno frente a la cámara Este"
              decoding="sync"
              loading="eager"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover object-center"
            />
          );
        }
        if (margaHere) {
          return (
            <img
              key="4B-marga"
              src={GAME_ASSETS.sceneEastCornerMarga}
              alt="Marga mirando a la cámara Este"
              decoding="sync"
              loading="eager"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover object-center"
            />
          );
        }
        return (
          <img
            key="4B-empty"
            src={GAME_ASSETS.camEastCorner}
            alt="Esquina Este con póster de reglas"
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover object-center"
          />
        );
      }

      /* ================= CAM 5: PARTS & SERVICE ================= */
      case '5':
        return (
          <img
            key={pipHere ? '5-pip' : '5-empty'}
            src={pipHere ? GAME_ASSETS.scenePartsPip : GAME_ASSETS.camPartsService}
            alt={pipHere ? 'Pip acechando en Partes y Servicios' : 'Partes y Servicios'}
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover object-center"
          />
        );

      /* ================= CAM 7: RESTROOMS ================= */
      case '7': {
        const restroomSrc = margaHere
          ? GAME_ASSETS.sceneRestroomsMarga
          : brunoHere
            ? GAME_ASSETS.sceneRestroomsBruno
            : GAME_ASSETS.camRestrooms;
        const restroomAlt = margaHere
          ? 'Marga en el pasillo de los baños'
          : brunoHere
            ? 'Bruno oculto junto a los baños'
            : 'Pasillo de Baños';
        return (
          <img
            key={`7-${restroomSrc}`}
            src={restroomSrc}
            alt={restroomAlt}
            decoding="sync"
            loading="eager"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover object-center"
          />
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 z-30 bg-black overflow-hidden animate-tablet-up">
      {/* Camera Feed Viewport: pure edge-to-edge fullscreen horizontal CCTV */}
      <div className="relative w-full h-full overflow-hidden">
        {camInfo.audioOnly ? (
          /* CAM 6 - Kitchen (Audio Only with live equalizer bars!) */
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#060708] text-center px-6">
            <div className="border-2 border-white/25 bg-black/70 px-8 py-6 sm:px-10 sm:py-8 shadow-[0_0_60px_rgba(0,0,0,0.95)]">
              <p className="font-crt text-4xl sm:text-6xl tracking-widest text-white/95">
                - SOLO AUDIO -
              </p>
              <p className="font-crt text-xl sm:text-3xl tracking-wider text-neutral-400 mt-1.5 sm:mt-2">
                VIDEO DESHABILITADO
              </p>

              {(margaHere || brunoHere) && (
                <div className="mt-5 sm:mt-7 flex flex-col items-center gap-3 sm:gap-4">
                  <div className="flex items-end gap-1.5 h-8 sm:h-10" aria-hidden="true">
                    {[0, 0.12, 0.25, 0.08, 0.3, 0.15, 0.22, 0.05].map((delay, i) => (
                      <span
                        key={i}
                        className="w-2 sm:w-2.5 h-full bg-amber-300/80 animate-audio-bar"
                        style={{ animationDelay: `${delay}s` }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-amber-200/90 font-crt text-xl sm:text-3xl tracking-wider">
                    <Volume2 className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                    <span>
                      {margaHere ? 'Ruido de ollas y platos...' : 'Risa grave distante...'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* True 3D Pre-Rendered CCTV Frame with subtle horizontal sweep */
          <div
            className="relative w-full h-full bg-black animate-cam-sweep"
            style={{
              filter: interferenceBurst
                ? 'grayscale(0.9) contrast(1.65) brightness(0.75)'
                : 'grayscale(0.24) contrast(1.12) brightness(1.04)',
            }}
          >
            {renderCameraFrame()}

            {/* Overhead security lens vignette */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,0.62) 100%)',
              }}
            />
          </div>
        )}
      </div>

      {/* Subtle fine analog static BELOW the minimap, border frame, and HUD */}
      <StaticNoiseCanvas
        opacity={interferenceBurst ? 0.36 : 0.09}
        intensity={interferenceBurst ? 1.15 : 0.85}
        className="z-20"
      />

      {/* Rugged CCTV Tablet Inner Frame */}
      <div className="pointer-events-none fixed inset-2 sm:inset-4 border-[2px] border-white/75 z-30 shadow-[inset_0_0_46px_rgba(0,0,0,0.7)]">
        {/* Blinking REC Indicator (real live CCTV state) */}
        <div className="absolute top-3 left-4 sm:top-4 sm:left-5 flex items-center gap-2.5 sm:gap-3">
          <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-red-600 shadow-[0_0_14px_rgba(220,38,38,0.95)] animate-rec-blink" />
          <span className="font-crt text-2xl sm:text-3xl tracking-widest text-white/95 drop-shadow">
            REC
          </span>
        </div>
      </div>

      {/* Minimap & Room Title cleanly docked bottom-right */}
      <div className="fixed bottom-[max(60px,calc(54px+env(safe-area-inset-bottom)))] sm:bottom-[74px] [@media(max-height:460px)]:bottom-[max(56px,calc(48px+env(safe-area-inset-bottom)))] right-[max(12px,env(safe-area-inset-right))] sm:right-8 z-40 flex flex-col items-end gap-1 sm:gap-1.5 pointer-events-none">
        <p className="font-crt text-xl sm:text-3xl [@media(max-height:460px)]:text-lg tracking-widest text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.98)] pr-1">
          {camInfo.code} · {camInfo.name}
        </p>

        <div
          className="relative w-[225px] sm:w-[325px] [@media(max-height:460px)]:w-[184px] aspect-[1.22/1] pointer-events-auto"
          aria-label="Mapa de cámaras de seguridad"
        >
          {/* Floorplan outline */}
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none opacity-90 drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)]"
            aria-hidden="true"
          >
            <path
              d="M22 10 L74 10 L74 62 L58 62 L58 92 L40 92 L40 62 L22 62 Z"
              fill="rgba(5,6,8,0.74)"
              stroke="rgba(255,255,255,0.78)"
              strokeWidth="1.25"
            />
            <line x1="36" y1="62" x2="36" y2="85" stroke="rgba(255,255,255,0.55)" strokeWidth="1.1" />
            <line x1="60" y1="62" x2="60" y2="85" stroke="rgba(255,255,255,0.55)" strokeWidth="1.1" />
            <rect
              x="40"
              y="84"
              width="16"
              height="10"
              fill="rgba(255,255,255,0.16)"
              stroke="rgba(255,255,255,0.9)"
              strokeWidth="1.25"
            />
            <text
              x="48"
              y="91"
              textAnchor="middle"
              fill="white"
              fontSize="4.6"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="700"
            >
              TÚ
            </text>
          </svg>

          {/* Tactile Camera Selector Buttons (razor-sharp ABOVE static noise!) */}
          {CAMERAS.map((cam) => {
            const isSelected = activeCam === cam.id;
            const isPartnerHere = partnerCam === cam.id;
            return (
              <button
                key={cam.id}
                type="button"
                onClick={() => onSelectCam(cam.id)}
                aria-pressed={isSelected}
                title={isPartnerHere ? `${cam.name} (${partnerTag} mirando)` : cam.name}
                style={{
                  left: `${cam.mapX}%`,
                  top: `${cam.mapY}%`,
                  width: `${cam.mapW}%`,
                  height: `${cam.mapH + 1.5}%`,
                }}
                className={`absolute flex flex-col items-center justify-center rounded-[2px] border-2 font-mono text-[10px] sm:text-[11px] font-bold leading-[1.02] transition-colors duration-75 touch-manipulation cursor-pointer active:scale-95 focus-visible:outline-2 focus-visible:outline-white shadow-[0_3px_10px_rgba(0,0,0,0.9)] ${
                  isSelected
                    ? 'bg-gradient-to-b from-[#96e33d] to-[#569419] border-white text-black shadow-[0_0_16px_rgba(130,210,48,0.9)]'
                    : isPartnerHere
                      ? 'bg-gradient-to-b from-[#2f6f9e] to-[#173d59] border-sky-300 text-white shadow-[0_0_14px_rgba(56,189,248,0.75)]'
                      : 'bg-gradient-to-b from-[#3d444b] to-[#1e2226] border-white/85 text-white hover:from-[#566069] hover:to-[#2f353c]'
                }`}
              >
                <span>CAM</span>
                <span>{cam.id}</span>
                {isPartnerHere && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 -right-1.5 bg-sky-400 text-black text-[8px] font-bold px-1 leading-tight rounded-[2px] border border-white/80 shadow"
                  >
                    {partnerTag}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Moving horizontal VHS interference bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 right-0 h-14 bg-gradient-to-b from-transparent via-white/8 to-transparent animate-crt-bar z-20"
      />
    </div>
  );
}
