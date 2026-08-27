import asset1 from "../assets/static/solidified-browser-layout/audio/01-drew-kent-you-ll-get-over-it-c8f57cd877.mp3";
import asset2 from "../assets/static/solidified-browser-layout/audio/02-caius-hurt-u-pt-2-0d050c5104.mp3";
import asset3 from "../assets/static/solidified-browser-layout/audio/03-adturnup-can-t-stop-floating-a18aafeac9.mp3";
import asset4 from "../assets/static/solidified-browser-layout/audio/04-blood-orange-vivid-light-58c95db0e0.mp3";
import asset5 from "../assets/static/solidified-browser-layout/audio/05-flawed-mangoes-absolution-5e32bd59fc.mp3";
import asset6 from "../assets/static/solidified-browser-layout/audio/06-hippie-sabotage-cryptic-captions-1b9c0d67e2.mp3";
import asset7 from "../assets/static/solidified-browser-layout/audio/07-i-love-you-project-wind-from-naruto-karaoke-version-a0a754e79c.mp3";
import asset8 from "../assets/static/solidified-browser-layout/audio/08-la-riviera-sans-lendemain-b69c261e2d.mp3";
import asset9 from "../assets/static/solidified-browser-layout/audio/09-echo-of-you-61c773309f.mp3";
import type { BgmTrack } from "@/canvas/persistence/bgm-storage";

export const defaultBgmTracks = [
  {
    id: "Drew Kent - You'll Get Over It.mp3-1777805908482-f7c401d0-7cc9-454a-ab81-85bcdb6e5794",
    name: "Drew Kent - You'll Get Over It",
    src: asset1,
    type: "audio/mpeg",
    addedAt: 1778215249784
  },
  {
    id: "Caius - Hurt U Pt. 2.mp3-1777790580167-67c4cb5b-e973-4315-b8be-514765af73b3",
    name: "Caius - Hurt U Pt. 2",
    src: asset2,
    type: "audio/mpeg",
    addedAt: 1778215249767
  },
  {
    id: "ADTurnUp - can't stop floating.mp3-1778238136123-5e619387-be66-4b03-9199-1dc22018e896",
    name: "ADTurnUp - can't stop floating",
    src: asset3,
    type: "audio/mpeg",
    addedAt: 1778238150762
  },
  {
    id: "Blood Orange - Vivid Light.mp3-1778238136259-4f9652ed-ab95-4ed3-91b0-0186c339d060",
    name: "Blood Orange - Vivid Light",
    src: asset4,
    type: "audio/mpeg",
    addedAt: 1778238150793
  },
  {
    id: "flawed mangoes - Absolution.mp3-1778238136288-7b1afbfe-0f30-41e6-8b07-13377cd5dbf2",
    name: "flawed mangoes - Absolution",
    src: asset5,
    type: "audio/mpeg",
    addedAt: 1778238150752
  },
  {
    id: "Hippie Sabotage - Cryptic Captions.mp3-1778238136209-9fc962f5-eccc-4536-ab3f-30b2f2dec08c",
    name: "Hippie Sabotage - Cryptic Captions",
    src: asset6,
    type: "audio/mpeg",
    addedAt: 1778238150824
  },
  {
    id: "I Love You! Project - Wind (From Naruto) [Karaoke Version].mp3-1778238136160-865711f7-2101-4fd0-a3ed-2b8d5da45283",
    name: "I Love You! Project - Wind (From Naruto) [Karaoke Version]",
    src: asset7,
    type: "audio/mpeg",
    addedAt: 1778238150805
  },
  {
    id: "La Riviera - Sans Lendemain.mp3-1778238136073-67c97838-0b8e-40d6-9dc6-9341c81c2bab",
    name: "La Riviera - Sans Lendemain",
    src: asset8,
    type: "audio/mpeg",
    addedAt: 1778238150865
  },
  {
    id: "echo-of-you-1778238124705",
    name: "Echo of You",
    src: asset9,
    type: "audio/mpeg",
    addedAt: 1778238150772
  }
] satisfies BgmTrack[];
