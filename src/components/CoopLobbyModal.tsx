import { useState } from 'react';
import { Check, Copy, Flame, Users, Wifi, X } from 'lucide-react';
import { CoopRole, CoopRoomSnapshot } from '../game/multiplayerTypes';
import { SECRET_NIGHT_ID } from '../game/types';

interface CoopLobbyModalProps {
  connecting: boolean;
  role: CoopRole | null;
  roomState: CoopRoomSnapshot | null;
  errorMsg: string | null;
  onClearError: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onStartGame: (night: number) => void;
  onStartSecretNight: () => void;
  onClose: () => void;
}

export function CoopLobbyModal({
  connecting,
  role,
  roomState,
  errorMsg,
  onClearError,
  onCreateRoom,
  onJoinRoom,
  onStartGame,
  onStartSecretNight,
  onClose,
}: CoopLobbyModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [selectedNight, setSelectedNight] = useState(1);
  const [copied, setCopied] = useState(false);

  const inRoom = Boolean(roomState && role);
  const p1Ready = Boolean(roomState?.players.p1?.connected);
  const p2Ready = Boolean(roomState?.players.p2?.connected);
  const bothReady = p1Ready && p2Ready;

  const handleCopy = async () => {
    if (!roomState) return;
    try {
      await navigator.clipboard.writeText(roomState.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/88 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-6">
      <div className="control-box-metal relative w-full max-w-2xl max-h-[94dvh] overflow-y-auto rounded-md border border-white/35 p-4 sm:p-6 [@media(max-height:460px)]:p-3.5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.95)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar Dúo Online"
          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center bg-black/60 hover:bg-white/15 border border-white/25 cursor-pointer touch-manipulation"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-2.5 pr-10 mb-3 sm:mb-4 [@media(max-height:460px)]:mb-2">
          <Users className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300" aria-hidden="true" />
          <div>
            <h2 className="font-display text-xl sm:text-3xl [@media(max-height:460px)]:text-lg font-bold tracking-wider uppercase leading-none">
              Dúo Online
            </h2>
            <p className="font-mono text-[10px] sm:text-xs text-neutral-400 mt-0.5">
              Dos dispositivos en la misma oficina · Dificultad aumentada
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-3 px-3 py-2 bg-red-950/80 border border-red-500/60 font-mono text-xs text-red-200 flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={onClearError}
              className="text-red-300 hover:text-white cursor-pointer text-[11px] underline"
            >
              OK
            </button>
          </div>
        )}

        {!inRoom ? (
          /* Entry screen: Create OR Join */
          <div className="grid grid-cols-1 sm:grid-cols-2 [@media(max-height:460px)]:grid-cols-2 gap-3 sm:gap-4">
            <div className="bg-black/45 border border-white/20 p-3.5 sm:p-4 flex flex-col justify-between gap-3">
              <div>
                <p className="font-crt text-2xl sm:text-3xl tracking-wider text-white">
                  Crear sala
                </p>
                <p className="font-mono text-[11px] text-neutral-400 mt-1">
                  Genera un código para invitar a tu compañero desde su celular o PC.
                </p>
              </div>
              <button
                type="button"
                disabled={connecting}
                onClick={onCreateRoom}
                className="push-btn-3d relative w-full py-2.5 sm:py-3 font-crt text-2xl sm:text-3xl tracking-wider bg-gradient-to-b from-white to-neutral-300 text-black border border-white hover:brightness-105 disabled:opacity-60 cursor-pointer touch-manipulation"
              >
                {connecting ? 'Conectando...' : 'Crear código'}
              </button>
            </div>

            <div className="bg-black/45 border border-white/20 p-3.5 sm:p-4 flex flex-col justify-between gap-3">
              <div>
                <p className="font-crt text-2xl sm:text-3xl tracking-wider text-white">
                  Unirse a sala
                </p>
                <p className="font-mono text-[11px] text-neutral-400 mt-1">
                  Ingresa el código de 4 caracteres que te pasaron.
                </p>
                <input
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => {
                    onClearError();
                    setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                  }}
                  placeholder="ABCD"
                  aria-label="Código de sala"
                  className="mt-2.5 w-full bg-black/80 border-2 border-white/40 focus:border-amber-300 px-3 py-2 text-center font-crt text-3xl tracking-[0.35em] text-amber-200 outline-none uppercase"
                />
              </div>
              <button
                type="button"
                disabled={connecting || joinCode.length < 4}
                onClick={() => onJoinRoom(joinCode)}
                className="push-btn-3d relative w-full py-2.5 sm:py-3 font-crt text-2xl sm:text-3xl tracking-wider bg-gradient-to-b from-[#495159] to-[#23282d] text-white border border-white/45 hover:brightness-115 disabled:opacity-45 cursor-pointer touch-manipulation"
              >
                {connecting ? 'Entrando...' : 'Entrar'}
              </button>
            </div>
          </div>
        ) : (
          /* Inside shared room waiting lobby */
          <div className="flex flex-col gap-3 sm:gap-4 [@media(max-height:460px)]:gap-2">
            {/* Room code + Player status row */}
            <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] [@media(max-height:460px)]:grid-cols-[auto_1fr] gap-3 items-stretch">
              <div className="bg-black/70 border-2 border-amber-300/60 px-4 py-2.5 flex flex-col items-center justify-center min-w-[156px]">
                <span className="font-mono text-[10px] tracking-widest text-neutral-400 uppercase">
                  Código de sala
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-crt text-4xl sm:text-5xl [@media(max-height:460px)]:text-3xl tracking-[0.22em] text-amber-200">
                    {roomState?.roomCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    aria-label="Copiar código"
                    className="p-1.5 bg-white/10 hover:bg-white/20 border border-white/30 cursor-pointer touch-manipulation"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div
                  className={`border px-3 py-2 flex flex-col justify-center ${
                    p1Ready
                      ? 'bg-emerald-950/40 border-emerald-400/55'
                      : 'bg-black/45 border-white/15'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Wifi className={`w-3.5 h-3.5 ${p1Ready ? 'text-emerald-300' : 'text-neutral-500'}`} />
                    <span className="font-mono text-[11px] font-semibold">
                      Jugador 1 {role === 'p1' ? '(Tú)' : ''}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-neutral-400 mt-0.5">
                    {p1Ready ? 'Conectado' : 'Esperando...'}
                  </span>
                </div>

                <div
                  className={`border px-3 py-2 flex flex-col justify-center ${
                    p2Ready
                      ? 'bg-emerald-950/40 border-emerald-400/55'
                      : 'bg-black/45 border-white/15'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Wifi className={`w-3.5 h-3.5 ${p2Ready ? 'text-emerald-300' : 'text-neutral-500'}`} />
                    <span className="font-mono text-[11px] font-semibold">
                      Jugador 2 {role === 'p2' ? '(Tú)' : ''}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-neutral-400 mt-0.5">
                    {p2Ready ? 'Conectado' : 'Esperando amigo...'}
                  </span>
                </div>
              </div>
            </div>

            {/* Night selector */}
            <div className="bg-black/45 border border-white/20 p-2.5 sm:p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-neutral-300 uppercase tracking-wider">
                  Selecciona la noche
                </span>
                <span className="font-mono text-[10px] text-amber-200/85">
                  {bothReady ? '¡Listos para jugar!' : 'Puedes empezar o esperar al compañero'}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSelectedNight(n)}
                    className={`py-1.5 sm:py-2 font-crt text-xl sm:text-2xl border cursor-pointer touch-manipulation ${
                      selectedNight === n
                        ? 'bg-white text-black border-white'
                        : 'bg-[#202429] text-neutral-200 border-white/30 hover:bg-[#2d333a]'
                    }`}
                  >
                    N{n}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedNight(SECRET_NIGHT_ID)}
                  title="Noche Secreta: Furia de Rocco (solo puerta izquierda)"
                  className={`py-1.5 sm:py-2 font-crt text-base sm:text-lg border flex items-center justify-center gap-0.5 cursor-pointer touch-manipulation ${
                    selectedNight === SECRET_NIGHT_ID
                      ? 'bg-red-600 text-white border-red-200 shadow-[0_0_16px_rgba(220,38,38,0.8)]'
                      : 'bg-[#351114] text-red-200 border-red-500/55 hover:bg-[#4e181d]'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>???</span>
                </button>
              </div>
              {selectedNight === SECRET_NIGHT_ID && (
                <p className="font-mono text-[11px] text-red-200/90">
                  Noche Secreta · Rocco corre sin parar únicamente por la puerta izquierda.
                </p>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onClose}
                className="push-btn-3d relative px-4 sm:px-5 py-2 font-crt text-xl sm:text-2xl tracking-wider bg-gradient-to-b from-[#3d4349] to-[#1f2326] border border-white/35 hover:brightness-115 cursor-pointer touch-manipulation"
              >
                Salir
              </button>
              <button
                type="button"
                onClick={() =>
                  selectedNight === SECRET_NIGHT_ID
                    ? onStartSecretNight()
                    : onStartGame(selectedNight)
                }
                className={`push-btn-3d relative flex-1 max-w-[280px] px-5 py-2 font-crt text-2xl sm:text-3xl tracking-wider border cursor-pointer touch-manipulation ${
                  selectedNight === SECRET_NIGHT_ID
                    ? 'bg-gradient-to-b from-red-500 to-red-800 text-white border-red-200'
                    : 'bg-gradient-to-b from-white to-neutral-300 text-black border-white'
                }`}
              >
                {selectedNight === SECRET_NIGHT_ID ? 'Iniciar Furia' : `Iniciar Noche ${selectedNight}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
