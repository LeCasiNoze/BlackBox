import { BenefitsDashboard } from "../components/BenefitsDashboard";
import { JourneyStep } from "../components/InterfaceMotion";
import * as React from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CalendarPlus,
  Camera,
  CarFront,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Gift,
  Repeat,
  House,
  Loader2,
  MapPin,
  MessageCircle,
  PencilLine,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  UserRound,
  LogOut,
  X,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { ImageLightbox, type LightboxImage } from "../components/ImageLightbox";
import { InstallAppButton } from "../components/InstallAppButton";
import { PortalLogin } from "../portal/PortalLogin";
import { PhotoRecommendationDialog } from "../components/PhotoRecommendationDialog";
import { ServicePicker } from "../components/ServicePicker";
import { QrCodeImage } from "../components/QrCodeImage";
import {
  SERVICE_CATALOG,
  SERVICE_CATEGORIES,
  type ServiceCatalogItem,
  type ServiceCategory,
} from "../lib/serviceCatalog";
import {
  appointmentDateTime,
  appointmentStatusClasses,
  appointmentStatusLabel,
  canChangeDay,
  cn,
  dateBlockParts,
  formatDateFR,
  formatTimeHHMM,
  formatUnixDateTimeFR,
  locationLabel,
  slotIsPast,
  slotLabel,
  slotWindowLabel,
  type AppointmentLocation,
  type AppointmentSlot,
  type AppointmentStatus,
  type DayStatus,
} from "../lib/portal";
import {
  checkClientPushServerStatus,
  clientPushPermission,
  clientPushSupported,
  enableClientPush,
} from "../lib/clientPush";
import { downloadIcs, googleCalendarUrl, type CalendarEvent } from "../lib/calendar";
import { Booking, type BookingRight } from "../portal/Booking";
import { Overview, type QuoteState } from "../portal/Overview";
import { postJson } from "../site/api";
import type { PlanKey } from "../site/api";
import { SubscriptionView } from "../subscription/SubscriptionView";
import { isLive, ofMonth, readyWash, type Subscription } from "../subscription/types";

const GOOGLE_REVIEWS_URL = "https://maps.app.goo.gl/SNXz7PaTRSWWMxLa8";
const INSTAGRAM_URL =
  "https://www.instagram.com/bryancarsdetailing?igsh=M3hpZGc4bTY2eHJs&utm_source=qr";
const TIKTOK_URL = "https://www.tiktok.com/@bryan.cars2";
const FACEBOOK_URL = "https://www.facebook.com/share/19DTYdaMvJ/?mibextid=wwXIfr";
const WHATSAPP_URL = "https://wa.me/message/FSJMNKNGPVTTK1";
const PHONE_URL = "tel:0603125186";

type ApiDaySlot = {
  slot: AppointmentSlot;
  status: DayStatus;
  time: string | null;
  location: AppointmentLocation | null;
  appointmentId: number | null;
};

type ApiDay = {
  date: string;
  day: number;
  slots: Record<AppointmentSlot, ApiDaySlot>;
};

type ApiMonth = {
  year: number;
  monthIndex: number;
  label: string;
  iso: string;
  days: ApiDay[];
};

type PendingCase = {
  id: number;
  multiplier: number;
  status: string;
  rewardTier: string | null;
  rewardBc: number | null;
  createdAt: number;
  openedAt: number | null;
};

type CaseOpenResult = {
  reward: { tier: string; label: string; bc: number };
  tiers: Array<{ key: string; label: string; proba: number; bc: number }>;
};

// "YYYY-MM-DD" -> "JJ/MM"
function formatShortDateFR(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

// Message indiquant ou/quand le client recupere son lot physique.
function buildGoodieDeliveryNote(
  appt: { date: string; slot?: string | null } | null | undefined,
): string {
  if (!appt || !appt.date) {
    return "Tu le recevras a ton prochain rendez-vous.";
  }
  return `Tu le recevras a ton rendez-vous du ${formatShortDateFR(appt.date)}.`;
}

type ApiClient = {
  id: number;
  slug: string;
  cardCode: string | null;
  firstName: string | null;
  lastName: string | null;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  clientType: "bbx" | "data" | "pro";
  isFounder: boolean;
  founderMediaUrl: string | null;
  addressLine1: string | null;
  postalCode: string | null;
  city: string | null;
  vehicleModel: string | null;
  vehiclePlate: string | null;
  termsAcceptedAt: number | null;
  welcomeEmailSentAt: number | null;
  bcPoints: number;
  bcPending: number;
  reviewBoxOpenedAt: number | null;
  reviewBoxReward: string | null;
  founderUntil: number | null;
};

type ClientVehicle = {
  id: number;
  clientId: number;
  label: string | null;
  model: string | null;
  plate: string | null;
  imageUrl: string | null;
  isPrimary: boolean;
  createdAt: number;
  updatedAt: number;
};

type RewardCatalogItem = {
  key: string;
  label: string;
  pointsCost: number;
};

type RewardRedemption = {
  id: number;
  clientId: number;
  rewardKey: string;
  rewardLabel: string;
  pointsCost: number;
  status: "requested" | "processed" | "cancelled";
  createdAt: number;
  updatedAt: number;
};

type PartnerForfait = {
  key: string;
  label: string;
  priceCents: number;
  currency: string;
  tagline: string;
  features: string[];
  startingAt?: boolean;
};

type PartnerOrder = {
  id: number;
  forfaitKey: string;
  forfaitLabel: string;
  amountCents: number;
  currency: string;
  checkoutReference: string;
  status: "pending" | "paid" | "failed" | "expired" | "cancelled" | "refunded";
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  vehicleModel: string | null;
  vehiclePlate: string | null;
  photos: string[];
  paidAt: number | null;
  createdAt: number;
};

type ForfaitApiResponse = {
  ok: boolean;
  paymentsReady: boolean;
  forfaits: PartnerForfait[];
  orders: PartnerOrder[];
  publicLink: string;
};

type ApiEvent = {
  id: number;
  title: string;
  description: string | null;
  audience: string;
  endsAt: number | null;
  requireInstagram: boolean;
  requireTiktok: boolean;
  requireFacebook: boolean;
  requireReview: boolean;
  conditionsText: string | null;
  conditionsLink: string | null;
  prizeKind: string;
  prizeText: string | null;
  participated: boolean;
  consolationReward: string | null;
  reviewDone: boolean;
};

type ApiResponse = {
  ok: boolean;
  client: ApiClient;
  vehicles: ClientVehicle[];
  rewardCatalog: RewardCatalogItem[];
  rewardRedemptions: RewardRedemption[];
  paymentsReady: boolean;
  subscriptions: Subscription[];
  lastBookableDate: string;
  serviceCatalog: ServiceCatalogItem[];
  serviceCategories: ServiceCategory[];
  month: ApiMonth;
  pendingCases: PendingCase[];
  event: ApiEvent | null;
  waitlist?: Array<{ date: string; slot: AppointmentSlot; createdAt: number }>;
  quoteRequest?: QuoteRequest | null;
  referral?: ReferralSummary | null;
};

type ReferralSummary = {
  code: string;
  shareUrl: string;
  discountPercent: number;
  qualifiedReferrals: number;
  pendingReferrals: number;
  availableRewards: number;
  reservedRewards: number;
  redeemedRewards: number;
  referredBy: { firstName: string | null; status: string } | null;
};

type QuoteRequest = {
  id: number;
  clientId: number;
  description: string | null;
  status: "pending" | "answered" | "accepted" | "paid" | "refused" | "archived";
  paymentStatus: "unpaid" | "pending" | "paid" | "failed" | "expired";
  estimatedPriceCents: number | null;
  discountPercent: number;
  discountCents: number;
  amountDueCents: number | null;
  discountSource: "referred_client" | "referrer_reward" | null;
  adminComment: string | null;
  createdAt: number;
  updatedAt: number;
  answeredAt: number | null;
  paidAt: number | null;
  refusalReason: string | null;
  refusalComment: string | null;
  vehicleId: number | null;
  vehicle: { id: number | null; label: string | null; model: string | null; plate: string | null };
  vehicleConditionScore: number | null;
  photos: string[];
  serviceItems: Array<{ key: string; category: string; label: string; founderOnly: boolean }>;
};

type PortalView = "home" | "subscription" | "booking" | "vehicles" | "shop" | "account" | "history";
type HistoryTab = "mine" | "community";
type GarageTab = "vehicles" | "add";

type ClientProfileDraft = {
  firstName: string;
  lastName: string;
  phone: string;
  addressLine1: string;
  postalCode: string;
  city: string;
};

type ClientAppointment = {
  id: number;
  date: string;
  slot: AppointmentSlot;
  time: string | null;
  status: AppointmentStatus;
  adminNote: string | null;
  userRating: number | null;
  userReview: string | null;
  vehicleId: number | null;
  vehicleLabel: string | null;
  vehicleModel: string | null;
  vehiclePlate: string | null;
  clientCleanlinessEstimate: ServiceLevel | null;
  adminCleanlinessEstimate: ServiceLevel | null;
  priceStatus:
    | "pending_admin"
    | "waiting_photos"
    | "waiting_client_approval"
    | "waiting_payment"
    | "approved"
    | "not_required"
    | "declined";
  photosRequestedAt: number | null;
  photosRequestMessage: string | null;
  priceComment: string | null;
  serviceKey: string | null;
  serviceLabel: string | null;
  serviceItems: Array<{ key: string; category: string; label: string; founderOnly: boolean }>;
  standardPriceCents: number | null;
  approvedPriceCents: number | null;
  amountPaidCents: number;
  paidAt: number | null;
  quoteExpiresAt: number | null;
  hasPhotos: boolean;
  location: AppointmentLocation | null;
  includedPlanName: string | null;
  eveDropOff: boolean;
  goodies?: string[];
};

type ServiceLevel = "clean" | "correct" | "dirty";

type ListClientAppointmentsResponse = {
  ok: boolean;
  appointments: ClientAppointment[];
};

type AppointmentPhoto = {
  id: number;
  url: string;
  label: string | null;
  category?: "before" | "after" | null;
};

type BookingImageDraft = {
  id: string;
  file: File;
  previewUrl: string;
};

type PublicShowcaseItem = {
  id: number;
  date: string;
  slot: AppointmentSlot;
  time: string | null;
  location: AppointmentLocation | null;
  vehicleId: number | null;
  vehicleLabel: string | null;
  vehicleModel: string | null;
  vehiclePlate: string | null;
  userRating: number | null;
  userReview: string | null;
  photos: AppointmentPhoto[];
};

type AppointmentPhotosResponse = {
  ok: boolean;
  photos: AppointmentPhoto[];
};

type PublicShowcaseResponse = {
  ok: boolean;
  items: PublicShowcaseItem[];
};

type SaveReviewResponse = {
  ok: boolean;
  appointment?: ClientAppointment;
};

type VehiclesResponse = {
  ok: boolean;
  vehicles: ClientVehicle[];
  vehicle?: ClientVehicle;
  error?: string;
};

type RewardRedeemResponse = {
  ok: boolean;
  bcPoints: number;
  rewardRedemptions: RewardRedemption[];
};

type VehicleDraft = {
  label: string;
  model: string;
  plate: string;
  imageFile: File | null;
  imagePreviewUrl: string | null;
};

type NavItem = {
  view: PortalView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const SLOT_ORDER: AppointmentSlot[] = ["morning", "afternoon"];

const PORTAL_NAV_ITEMS: NavItem[] = [
  { view: "home", label: "Accueil", icon: House },
  { view: "subscription", label: "Abonnement", icon: Repeat },
  { view: "booking", label: "Réserver", icon: CalendarClock },
  { view: "shop", label: "Avantages", icon: Gift },
  { view: "account", label: "Compte", icon: UserRound },
];



// Tier colors pour le reel CS:GO.
const TIER_COLORS: Record<string, string> = {
  commun: "#9ca3af",
  peu_commun: "#38bdf8",
  rare: "#a855f7",
  epique: "#ec4899",
  legendaire: "#e8c98a",
  // Lots de la box avis Google
  desodorisant: "#9ca3af",
  microfibre: "#38bdf8",
  tapis: "#a855f7",
  founder_1m: "#e8c98a",
  bc_250: "#ec4899",
  pack3: "#e8c98a",
};

// Largeur d'une carte du reel + gap en px (doit matcher le CSS).
const REEL_CARD_WIDTH = 180;
const REEL_GAP = 12;
const REEL_STEP = REEL_CARD_WIDTH + REEL_GAP;
// Reel long pour plus de suspens; la carte gagnante est tout pres de la fin.
const REEL_LENGTH = 90;
const WINNER_INDEX = 82;
const REEL_SPIN_MS = 6800;

type CaseTier = { key: string; label: string; proba: number; bc: number };

const FALLBACK_TIER: CaseTier = { key: "commun", label: "Commun", proba: 1, bc: 0 };

// --- Sons synthetises (Web Audio, aucun fichier) pour l'ouverture de box ----
let sharedAudioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedAudioCtx) sharedAudioCtx = new Ctor();
    if (sharedAudioCtx.state === "suspended") void sharedAudioCtx.resume();
    return sharedAudioCtx;
  } catch (_error) {
    return null;
  }
}

// A appeler dans le gestionnaire de clic d'ouverture pour debloquer l'audio.
function unlockAudio() {
  getAudioCtx();
}

function playReelTick() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "square";
  osc.frequency.value = 1050 + Math.random() * 160;
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.07, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.06);
}

// Son d'ouverture: balayage montant qui installe le suspens.
function playOpenSound() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sawtooth";
  const t = ctx.currentTime;
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(780, t + 0.5);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.09, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.65);
}

const WIN_SEQUENCES: Record<string, number[]> = {
  commun: [523.25, 659.25],
  peu_commun: [523.25, 659.25, 783.99],
  rare: [523.25, 659.25, 783.99, 1046.5],
  epique: [523.25, 659.25, 783.99, 1046.5, 1318.5],
  legendaire: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98],
  // Lots de la box avis (par rarete croissante)
  desodorisant: [523.25, 659.25],
  microfibre: [523.25, 659.25, 783.99],
  tapis: [523.25, 659.25, 783.99, 1046.5],
  founder_1m: [523.25, 659.25, 783.99, 1046.5, 1318.5],
  bc_250: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98],
  pack3: [523.25, 659.25, 783.99, 1046.5, 1318.5],
};

function playWinSound(tier: string) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const notes = WIN_SEQUENCES[tier] ?? WIN_SEQUENCES.commun;
  const now = ctx.currentTime;
  notes.forEach((freq, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    const start = now + index * 0.09;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.5);
  });
}

const CONFETTI_BY_TIER: Record<string, number> = {
  commun: 22,
  peu_commun: 34,
  rare: 50,
  epique: 72,
  legendaire: 110,
  desodorisant: 22,
  microfibre: 34,
  tapis: 55,
  founder_1m: 85,
  bc_250: 110,
  pack3: 95,
};

const CONFETTI_COLORS = ["#e8c98a", "#4cc6ff", "#ffffff", "#43d79d", "#ff7d89", "#a855f7"];

function buildReelItems(
  tiers: CaseTier[],
  wonTier: string,
): Array<{ tier: CaseTier; isWinner: boolean }> {
  if (tiers.length === 0) return [];
  const totalProba = tiers.reduce((acc, t) => acc + t.proba, 0) || 1;

  function pickTier(): CaseTier {
    let rand = Math.random() * totalProba;
    for (const t of tiers) {
      rand -= t.proba;
      if (rand <= 0) return t;
    }
    return tiers[tiers.length - 1] ?? FALLBACK_TIER;
  }

  // Tiers les plus rares en premier, pour faire "passer" de gros lots.
  const rarest = [...tiers].sort((a, b) => a.proba - b.proba);
  const bigSpots = new Set([
    WINNER_INDEX - 2,
    WINNER_INDEX - 5,
    WINNER_INDEX - 9,
    WINNER_INDEX - 15,
    WINNER_INDEX - 24,
    20,
    44,
  ]);

  return Array.from({ length: REEL_LENGTH }, (_, index) => {
    if (index === WINNER_INDEX) {
      const winnerTier = tiers.find((t) => t.key === wonTier) ?? tiers[0] ?? FALLBACK_TIER;
      return { tier: winnerTier, isWinner: true };
    }
    if (bigSpots.has(index) && rarest.length > 0) {
      const tier = rarest[index % Math.min(2, rarest.length)] ?? rarest[0];
      return { tier, isWinner: false };
    }
    return { tier: pickTier(), isWinner: false };
  });
}

type CaseOpeningModalProps = {
  caseItem: PendingCase;
  result: CaseOpenResult | null;
  reelRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onSpinEnd: () => void;
  rewardUnit?: "bc" | "goodie";
  title?: string;
  eyebrow?: string;
  deliveryNote?: string | null;
};

function CaseOpeningModal({
  result,
  reelRef,
  onClose,
  onSpinEnd,
  rewardUnit = "bc",
  title,
  eyebrow,
  deliveryNote,
}: CaseOpeningModalProps) {
  const isGoodie = rewardUnit === "goodie";
  const [reelItems, setReelItems] = React.useState<
    Array<{ tier: CaseTier; isWinner: boolean }>
  >([]);
  const [translateX, setTranslateX] = React.useState(0);
  const [revealed, setRevealed] = React.useState(false);
  const hasAnimated = React.useRef(false);

  // Construire le reel dès qu'on a le resultat.
  React.useEffect(() => {
    if (!result) return;
    setReelItems(buildReelItems(result.tiers, result.reward.tier));
  }, [result]);

  // Declencher l'animation une seule fois apres que les items sont places.
  React.useEffect(() => {
    if (reelItems.length === 0 || hasAnimated.current) return;
    hasAnimated.current = true;

    let revealTimeout: number | null = null;
    let tickTimeout: number | null = null;
    let tickStopped = false;
    let tickDelay = 45;

    // Son d'ouverture (balayage) au lancement.
    playOpenSound();

    // Tic-tac du reel qui ralentit progressivement (effet CS:GO).
    function scheduleTick() {
      if (tickStopped) return;
      playReelTick();
      tickDelay = Math.min(tickDelay * 1.1, 320);
      tickTimeout = window.setTimeout(scheduleTick, tickDelay);
    }

    // Un tick pour que le DOM peuple les cartes avant de changer le transform.
    const raf = window.requestAnimationFrame(() => {
      // Centrer la carte gagnante sous le pointeur (milieu du conteneur visible).
      // Le reel a un paddingLeft = REEL_STEP, donc la carte i est centree a
      // (i + 1) * REEL_STEP + REEL_CARD_WIDTH / 2 dans le repere du reel.
      const containerWidth = reelRef.current?.parentElement?.clientWidth ?? 600;
      const target =
        containerWidth / 2 - (WINNER_INDEX + 1) * REEL_STEP - REEL_CARD_WIDTH / 2;
      setTranslateX(target);
      scheduleTick();

      // Apres la duree de la transition, on revele le resultat.
      revealTimeout = window.setTimeout(() => {
        tickStopped = true;
        if (tickTimeout !== null) window.clearTimeout(tickTimeout);
        setRevealed(true);
        if (result) playWinSound(result.reward.tier);
        onSpinEnd();
      }, REEL_SPIN_MS + 250);
    });

    return () => {
      tickStopped = true;
      window.cancelAnimationFrame(raf);
      if (revealTimeout !== null) window.clearTimeout(revealTimeout);
      if (tickTimeout !== null) window.clearTimeout(tickTimeout);
    };
  // onSpinEnd/reelRef/result sont stables au moment du declenchement.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reelItems]);

  const wonTierColor = result ? (TIER_COLORS[result.reward.tier] ?? "#e8c98a") : "#e8c98a";
  const highlightWin =
    result?.reward.tier === "legendaire" ||
    result?.reward.tier === "founder_1m" ||
    result?.reward.tier === "bc_250";

  return (
    <motion.div
      className="fixed inset-0 z-[57] flex flex-col items-center justify-center bg-black/90 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22 }}
      onClick={revealed ? onClose : undefined}
    >
      <motion.div
        className="bb-surface-strong relative flex w-full max-w-3xl flex-col gap-6 overflow-hidden p-6 md:p-8"
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Confettis a la revelation (densite selon la rarete) */}
        {revealed && result && (
          <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden="true">
            {Array.from({ length: CONFETTI_BY_TIER[result.reward.tier] ?? 30 }).map((_, index) => {
              const total = CONFETTI_BY_TIER[result.reward.tier] ?? 30;
              return (
                <span
                  className="bb-confetti-piece"
                  key={index}
                  style={{
                    left: `${(index / total) * 100}%`,
                    background: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
                    animationDelay: `${(index % 12) * 0.06}s`,
                    animationDuration: `${1.7 + (index % 5) * 0.35}s`,
                  }}
                />
              );
            })}
          </div>
        )}

        {/* En-tete */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="bb-eyebrow">{eyebrow ?? "BC'Coins"}</p>
            <h3 className="bb-display mt-2 text-2xl font-semibold text-white">
              {title ?? "Ouverture de case fidélité"}
            </h3>
          </div>
          {revealed && (
            <button className="bb-button-ghost" onClick={onClose} type="button">
              Fermer
            </button>
          )}
        </div>

        {/* Zone du reel */}
        <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-black/40">
          {/* Marqueur central */}
          <div
            className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-0.5 -translate-x-1/2"
            style={{ background: wonTierColor, boxShadow: `0 0 12px 3px ${wonTierColor}66` }}
          />
          {/* Degradees masquants sur les cotes */}
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-black/80 to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-gradient-to-l from-black/80 to-transparent" />

          {/* Reel scrollable */}
          <div className="overflow-hidden py-4">
            <div
              ref={reelRef}
              style={{
                display: "flex",
                gap: REEL_GAP,
                transform: `translateX(${translateX}px)`,
                transition:
                  reelItems.length > 0
                    ? `transform ${REEL_SPIN_MS}ms cubic-bezier(0.08, 0.72, 0.12, 1)`
                    : "none",
                willChange: "transform",
                paddingLeft: REEL_STEP,
              }}
            >
              {reelItems.length === 0 ? (
                // Placeholder pendant le chargement de la reponse serveur.
                Array.from({ length: 7 }).map((_, i) => (
                  <div
                    className="flex-shrink-0 animate-pulse rounded-[16px] border border-white/10 bg-white/[0.04]"
                    key={i}
                    style={{ width: REEL_CARD_WIDTH, height: 100 }}
                  />
                ))
              ) : (
                reelItems.map((item, index) => {
                  const color = TIER_COLORS[item.tier.key] ?? "#9ca3af";
                  return (
                    <div
                      className="flex-shrink-0 flex flex-col items-center justify-center rounded-[16px] border px-3 py-4 text-center"
                      key={index}
                      style={{
                        width: REEL_CARD_WIDTH,
                        borderColor: `${color}44`,
                        background: `linear-gradient(180deg, ${color}14, ${color}06)`,
                      }}
                    >
                      <Gift className="h-6 w-6" style={{ color }} />
                      <p className="mt-2 text-xs font-semibold text-white">{item.tier.label}</p>
                      {!isGoodie && (
                        <p className="mt-1 text-[11px]" style={{ color }}>
                          +{item.tier.bc} BC
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Etat : en cours */}
        {!revealed && (
          <div className="flex items-center justify-center gap-3 py-2 text-sm text-white/60">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            {result ? "Ouverture en cours..." : "Connexion au serveur..."}
          </div>
        )}

        {/* Resultat revele */}
        {revealed && result && (
          <motion.div
            className={cn(
              "flex flex-col items-center gap-4 rounded-[18px] border p-6 text-center",
              highlightWin
                ? "border-accent/50 bg-accent/10 shadow-[0_0_48px_rgb(var(--bb-accent-rgb)/0.25)]"
                : "border-white/10 bg-white/[0.04]",
            )}
            initial={{ opacity: 0, scale: 0.85, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 18, delay: 0.05 }}
          >
            {isGoodie ? (
              <>
                <motion.div
                  className="text-3xl font-bold md:text-4xl"
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 13, delay: 0.18 }}
                  style={{
                    color: wonTierColor,
                    textShadow: highlightWin ? `0 0 24px ${wonTierColor}` : undefined,
                  }}
                >
                  {result.reward.label}
                </motion.div>
                <p className="text-sm text-white/60">
                  {result.reward.tier === "bc_250"
                    ? "250 BC'Coins ajoutés à ton compte !"
                    : result.reward.tier === "founder_1m"
                      ? "1 mois Fondateur offert — on l'active pour toi."
                      : (deliveryNote ?? "À récupérer à ton prochain rendez-vous.")}
                </p>
              </>
            ) : (
              <>
                <motion.div
                  className="text-5xl font-bold"
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 13, delay: 0.18 }}
                  style={{
                    color: wonTierColor,
                    textShadow: highlightWin ? `0 0 24px ${wonTierColor}` : undefined,
                  }}
                >
                  +{result.reward.bc} BC
                </motion.div>
                <div>
                  <p className="text-lg font-semibold" style={{ color: wonTierColor }}>
                    {result.reward.label}
                  </p>
                  <p className="mt-1 text-sm text-white/55">
                    BC&apos;Coins crédités sur votre compte
                  </p>
                </div>
              </>
            )}
            <button
              className="bb-button-brand mt-2 px-8 py-3"
              onClick={onClose}
              type="button"
            >
              {highlightWin ? "Incroyable !" : "Génial !"}
            </button>
          </motion.div>
        )}

      </motion.div>
    </motion.div>
  );
}

// --- URL cachee de demonstration: rejoue l'animation d'ouverture de box ---
const DEMO_CASE_TIERS: CaseTier[] = [
  { key: "commun", label: "Commun", proba: 0.6, bc: 20 },
  { key: "peu_commun", label: "Peu commun", proba: 0.25, bc: 50 },
  { key: "rare", label: "Rare", proba: 0.1, bc: 120 },
  { key: "epique", label: "Épique", proba: 0.04, bc: 350 },
  { key: "legendaire", label: "Légendaire", proba: 0.01, bc: 1000 },
];

function rollDemoCaseResult(): CaseOpenResult {
  let rand = Math.random();
  let picked = DEMO_CASE_TIERS[0];
  for (const tier of DEMO_CASE_TIERS) {
    if (rand < tier.proba) {
      picked = tier;
      break;
    }
    rand -= tier.proba;
  }
  return {
    reward: { tier: picked.key, label: picked.label, bc: picked.bc },
    tiers: DEMO_CASE_TIERS,
  };
}

export function CaseDemoPage() {
  const [round, setRound] = React.useState(0);
  const [result, setResult] = React.useState<CaseOpenResult | null>(null);
  const reelRef = React.useRef<HTMLDivElement | null>(null);

  const demoCase: PendingCase = {
    id: -1,
    multiplier: 1,
    status: "pending",
    rewardTier: null,
    rewardBc: null,
    createdAt: 0,
    openedAt: null,
  };

  // Simule la reponse serveur puis lance l'animation; "Fermer/Genial" rejoue.
  React.useEffect(() => {
    setResult(null);
    const timeout = window.setTimeout(() => setResult(rollDemoCaseResult()), 500);
    return () => window.clearTimeout(timeout);
  }, [round]);

  return (
    <CaseOpeningModal
      caseItem={demoCase}
      key={round}
      onClose={() => setRound((value) => value + 1)}
      onSpinEnd={() => undefined}
      reelRef={reelRef}
      result={result}
    />
  );
}

function useQuery() {
  const { search } = useLocation();
  return React.useMemo(() => new URLSearchParams(search), [search]);
}

function normalizePortalView(value: string | null): PortalView {
  if (value === "subscription") return "subscription";
  if (value === "booking") return "booking";
  if (value === "vehicles") return "vehicles";
  if (value === "shop") return "shop";
  if (value === "account") return "account";
  if (value === "history") return "history";
  return "home";
}


function formatMoneyCents(amountCents: number, currency = "EUR") {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
  }).format(amountCents / 100);
}

function forfaitStatusLabel(status: string) {
  switch (status) {
    case "paid":
      return "Payé";
    case "pending":
      return "En attente";
    case "failed":
      return "Échoué";
    case "expired":
      return "Expiré";
    case "cancelled":
      return "Annulé";
    case "refunded":
      return "Remboursé";
    default:
      return status;
  }
}

function forfaitStatusClasses(status: string) {
  switch (status) {
    case "paid":
      return "border-[#43d79d]/30 bg-[#43d79d]/10 text-[#7ce7c0]";
    case "failed":
    case "expired":
    case "cancelled":
      return "border-[#ff7d89]/30 bg-[#ff7d89]/10 text-[#ffb3ba]";
    default:
      return "border-white/15 bg-white/[0.05] text-white/70";
  }
}





function previewNote(note: string | null) {
  if (!note) return "Aucun compte-rendu admin pour cette prestation.";
  return note.length > 120 ? `${note.slice(0, 120)}...` : note;
}

function vehicleTitle(vehicle: {
  label?: string | null;
  model?: string | null;
  plate?: string | null;
}) {
  const rawLabel = vehicle.label?.trim().toLowerCase();
  // Compare a la valeur stockee (non accentuee) — ne pas accentuer ici.
  if (rawLabel === "véhicule fondateur") {
    return "Véhicule";
  }
  return vehicle.label || vehicle.model || vehicle.plate || "Véhicule";
}

function vehicleSubtitle(vehicle: {
  label?: string | null;
  model?: string | null;
  plate?: string | null;
}) {
  const parts = [vehicle.model].filter(Boolean);
  return parts.length > 0 ? parts.join(" / ") : "Aucun détail du véhicule";
}


function rewardStatusLabel(status: RewardRedemption["status"]) {
  if (status === "processed") return "Traitée";
  if (status === "cancelled") return "Annulée";
  return "Demandée";
}

function nextFreeSlot(days: ApiDay[]) {
  for (const day of days) {
    for (const slot of SLOT_ORDER) {
      if (day.slots[slot].status === "free" && !slotIsPast(day.date, slot)) {
        return { date: day.date, slot };
      }
    }
  }

  return null;
}






function nextAppointment(appointments: ClientAppointment[]) {
  return (
    [...appointments]
      .filter((appointment) => {
        if (appointment.status === "cancelled") return false;
        return appointmentDateTime(appointment).getTime() >= Date.now();
      })
      .sort(
        (left, right) =>
          appointmentDateTime(left).getTime() - appointmentDateTime(right).getTime(),
      )[0] ?? null
  );
}

function AppointmentsEmpty({ copy }: { copy: string }) {
  return (
    <div className="bb-surface flex flex-col items-start gap-3 p-6">
      <div className="inline-flex rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-accent">
        <CalendarClock className="h-5 w-5" />
      </div>
      <div>
        <h3 className="text-lg font-semibold text-white">Aucune fiche pour le moment</h3>
        <p className="mt-2 max-w-lg text-sm leading-6 text-white/65">{copy}</p>
      </div>
    </div>
  );
}



function RatingStars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: 5 }).map((_, index) => {
        const active = index < rating;
        return (
          <Star
            className={cn(
              "h-4 w-4",
              active ? "fill-accent text-accent" : "text-white/20",
            )}
            key={index}
          />
        );
      })}
    </div>
  );
}

export function ClientCardPage() {
  const params = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const query = useQuery();

  const slug = params.slug || "card01";
  const monthParam = query.get("m");
  const requestedView = normalizePortalView(query.get("view"));
  const appointmentIdParam = query.get("appointmentId");
  const reviewParam = query.get("review");

  const [data, setData] = React.useState<ApiResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = React.useState(false);
  const [appointments, setAppointments] = React.useState<ClientAppointment[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = React.useState(true);
  const [communityItems, setCommunityItems] = React.useState<PublicShowcaseItem[]>([]);
  const [communityLoading, setCommunityLoading] = React.useState(true);
  const [invoices, setInvoices] = React.useState<
    Array<{
      id: number | string;
      number: string;
      label: string;
      amountCents: number;
      currency: string;
      paidAt: number | null;
    }>
  >([]);
  // Section avis: uniquement les retours avec une note etoilee et/ou un
  // commentaire ecrit (on n'affiche plus les photos).
  const communityReviews = React.useMemo(
    () =>
      communityItems.filter(
        (item) => item.userRating || (item.userReview && item.userReview.trim() !== ""),
      ),
    [communityItems],
  );
  const [busyAction, setBusyAction] = React.useState(false);
  const [reloadToken, setReloadToken] = React.useState(0);
  // Confirmation avant annulation d'un RDV (evite les annulations accidentelles).
  const [cancelConfirm, setCancelConfirm] = React.useState<{
    date: string;
    slot: AppointmentSlot;
  } | null>(null);
  const [garageTab, setGarageTab] = React.useState<GarageTab>("vehicles");
  const [bookingImageDrafts, setBookingImageDrafts] = React.useState<BookingImageDraft[]>([]);
  // Devis : modale, description, photos.
  const [quoteModalOpen, setQuoteModalOpen] = React.useState(false);
  const [quoteNote, setQuoteNote] = React.useState("");
  const [quoteServiceKeys, setQuoteServiceKeys] = React.useState<string[]>([]);
  const [quoteVehicleId, setQuoteVehicleId] = React.useState<number | null>(null);
  const [quoteConditionScore, setQuoteConditionScore] = React.useState(5);
  const [quoteWizardStep, setQuoteWizardStep] = React.useState(1);
  const [quotePhotoWarningOpen, setQuotePhotoWarningOpen] = React.useState(false);
  const [quoteImageDrafts, setQuoteImageDrafts] = React.useState<BookingImageDraft[]>([]);
  const [quoteBusy, setQuoteBusy] = React.useState(false);
  const quoteImageInputRef = React.useRef<HTMLInputElement | null>(null);

  const [selectedAppointment, setSelectedAppointment] =
    React.useState<ClientAppointment | null>(null);
  const [appointmentPhotos, setAppointmentPhotos] = React.useState<AppointmentPhoto[]>([]);
  const [appointmentPhotosLoading, setAppointmentPhotosLoading] = React.useState(false);
  const [reviewRating, setReviewRating] = React.useState(0);
  const [reviewText, setReviewText] = React.useState("");
  const [savingReview, setSavingReview] = React.useState(false);
  const [lightboxUrl, setLightboxUrl] = React.useState<string | null>(null);
  const [lightboxImages, setLightboxImages] = React.useState<LightboxImage[]>([]);
  const [toast, setToast] = React.useState<string | null>(null);
  const [contactModalOpen, setContactModalOpen] = React.useState(false);
  const [profileInfoOpen, setProfileInfoOpen] = React.useState(false);
  const [profileInfoBusy, setProfileInfoBusy] = React.useState(false);
  const [profileInfoDraft, setProfileInfoDraft] = React.useState<ClientProfileDraft>({
    firstName: "",
    lastName: "",
    phone: "",
    addressLine1: "",
    postalCode: "",
    city: "",
  });
  const [pushPermission, setPushPermission] = React.useState<NotificationPermission | "unsupported">(
    () => clientPushPermission(),
  );
  const [pushBusy, setPushBusy] = React.useState(false);
  const [pushServerSubscribed, setPushServerSubscribed] = React.useState<boolean | null>(null);
  // Le navigateur peut afficher "granted" alors que la ligne d'abonnement a ete
  // supprimee ou reassignee en base (endpoint partage avec un autre role) : on ne
  // considere actif que si les deux signaux concordent.
  const pushEffectivelyActive = pushPermission === "granted" && pushServerSubscribed !== false;
  const [notifPromptOpen, setNotifPromptOpen] = React.useState(false);
  const [notifBannerDismissed, setNotifBannerDismissed] = React.useState<boolean>(() => {
    try {
      return !!window.sessionStorage.getItem(`bb-notif-banner:${slug}`);
    } catch {
      return false;
    }
  });
  const lastOpenedAppointmentIdRef = React.useRef<number | null>(null);
  const reviewSectionRef = React.useRef<HTMLElement | null>(null);
  const appointmentsEverLoadedRef = React.useRef(false);
  const [historyTab, setHistoryTab] = React.useState<HistoryTab>("mine");
  const [historyFilter, setHistoryFilter] = React.useState<
    "all" | "requested" | "confirmed" | "done"
  >("requested");
  const [activeVehicleId, setActiveVehicleId] = React.useState<number | null>(null);
  const [vehicleModalOpen, setVehicleModalOpen] = React.useState(false);
  const [vehicleModalMode, setVehicleModalMode] = React.useState<"create" | "edit">("create");
  const [vehicleEditingId, setVehicleEditingId] = React.useState<number | null>(null);
  const [vehicleDraft, setVehicleDraft] = React.useState<VehicleDraft>({
    label: "",
    model: "",
    plate: "",
    imageFile: null,
    imagePreviewUrl: null,
  });
  const [savingVehicle, setSavingVehicle] = React.useState(false);
  const [deletingVehicleId, setDeletingVehicleId] = React.useState<number | null>(null);
  const [redeemingRewardKey, setRedeemingRewardKey] = React.useState<string | null>(null);
  const [forfaitData, setForfaitData] = React.useState<ForfaitApiResponse | null>(null);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const bookingImagesRef = React.useRef<BookingImageDraft[]>([]);
  const bookingImageInputRef = React.useRef<HTMLInputElement | null>(null);
  const handledQuotePaymentRef = React.useRef<string | null>(null);
  const [reviewBoxResult, setReviewBoxResult] = React.useState<CaseOpenResult | null>(null);
  const [reviewBoxOpen, setReviewBoxOpen] = React.useState(false);
  const [reviewBoxBusy, setReviewBoxBusy] = React.useState(false);
  const [reviewBoxDeliveryNote, setReviewBoxDeliveryNote] = React.useState<string | null>(null);
  const reviewReelRef = React.useRef<HTMLDivElement>(null);
  const [eventBoxResult, setEventBoxResult] = React.useState<CaseOpenResult | null>(null);
  const [eventBoxOpen, setEventBoxOpen] = React.useState(false);
  const [eventBoxDeliveryNote, setEventBoxDeliveryNote] = React.useState<string | null>(null);
  const [eventModalOpen, setEventModalOpen] = React.useState(false);
  const [participateBusy, setParticipateBusy] = React.useState(false);
  const [recapOpen, setRecapOpen] = React.useState(false);
  const [recapLoading, setRecapLoading] = React.useState(false);
  const [recapData, setRecapData] = React.useState<{
    year: number;
    visits: number;
    amountPaidCents: number;
    bcEarned: number;
    vehicles: number;
    reviews: number;
    photos: number;
  } | null>(null);
  const [assistantOpen, setAssistantOpen] = React.useState(false);
  const [refusingQuote, setRefusingQuote] = React.useState(false);
  const [refusalReason, setRefusalReason] = React.useState("trop_cher");
  const [refusalComment, setRefusalComment] = React.useState("");
  // Bulle assistant deplaçable (drag & drop). chatPos null = position par defaut.
  const [chatPos, setChatPos] = React.useState<{ x: number; y: number } | null>(null);
  const chatDragRef = React.useRef<{ startX: number; startY: number; moved: boolean } | null>(null);
  const [assistantScreen, setAssistantScreen] = React.useState("root");
  const eventReelRef = React.useRef<HTMLDivElement>(null);
  const [eventPrereqs, setEventPrereqs] = React.useState({
    instagram: false,
    tiktok: false,
    facebook: false,
    review: false,
    condition: false,
  });
  React.useEffect(() => {
    let active = true;

    async function loadClient() {
      try {
        setLoading(true);
        setError(null);

        const url = new URL(`/api/client/${encodeURIComponent(slug)}`, window.location.origin);
        if (monthParam) {
          url.searchParams.set("m", monthParam);
        }

        const response = await fetch(url.toString());
        if (!active) return;
        setNeedsLogin(response.status === 401);
        if (response.status === 401) return;
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const json = (await response.json()) as ApiResponse;
        if (!json.ok) throw new Error("invalid_payload");
        if (!active) return;

        setData(json);
      } catch (loadError) {
        if (active) {
          setError("Impossible de charger votre espace client.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadClient();

    return () => {
      active = false;
    };
  }, [slug, monthParam, reloadToken]);

  // Ouverture automatique de la modale "Votre estimation" depuis un lien d'email (?devis=1)
  React.useEffect(() => {
    if (!data) return;
    const search = new URLSearchParams(window.location.search);
    if (
      search.get("devis") === "1" ||
      search.get("quote") === "1" ||
      search.get("openQuote") === "1" ||
      search.get("quoteId")
    ) {
      setQuoteModalOpen(true);
    }
  }, [data]);

  React.useEffect(() => {
    if (!data || data.client.clientType === "pro") return;
    if (quoteVehicleId || data.vehicles.length !== 1) return;
    setQuoteVehicleId(data.vehicles[0].id);
  }, [data, quoteVehicleId]);

  React.useEffect(() => {
    if (!data?.quoteRequest || query.get("quotePaid") !== "1") return;
    const key = `${slug}:${data.quoteRequest.id}`;
    if (handledQuotePaymentRef.current === key) return;
    handledQuotePaymentRef.current = key;
    void (async () => {
      try {
        const response = await fetch(`/api/client/${encodeURIComponent(slug)}/quote/sync-payment`, {
          method: "POST",
        });
        const json = await response.json().catch(() => ({}));
        if (response.ok && json.ok) {
          setReloadToken((value) => value + 1);
          if (json.quoteRequest?.paymentStatus === "paid") {
            showToast("Paiement reçu. Choisissez maintenant votre disponibilité.");
          }
        }
      } catch {
        showToast("Le paiement sera synchronisé automatiquement dans quelques instants.");
      }
    })();
  }, [data?.quoteRequest, query, slug]);

  // Forfaits partenaire (comptes pro): charge la grille + le suivi des
  // paiements et rafraichit toutes les 15s tant que la vue est ouverte.
  React.useEffect(() => {
    if (!data || data.client.clientType !== "pro" || requestedView !== "shop") {
      return;
    }

    let active = true;

    async function loadForfaits() {
      try {
        const response = await fetch(`/api/client/${encodeURIComponent(slug)}/forfaits`);
        if (!response.ok) return;
        const json = (await response.json()) as ForfaitApiResponse;
        if (active && json.ok) {
          setForfaitData(json);
        }
      } catch {
        // suivi best-effort: on garde les donnees precedentes
      }
    }

    void loadForfaits();
    const interval = window.setInterval(() => void loadForfaits(), 15000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [data, requestedView, slug]);

  React.useEffect(() => {
    let active = true;

    async function loadAppointments() {
      try {
        // N'affiche le loader qu'au premier chargement; les rafraichissements
        // en arriere-plan (polling, focus) restent silencieux.
        if (!appointmentsEverLoadedRef.current) {
          setAppointmentsLoading(true);
        }

        const response = await fetch(`/api/client/${encodeURIComponent(slug)}/appointments`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const json = (await response.json()) as ListClientAppointmentsResponse;
        if (!json.ok) throw new Error("invalid_payload");
        if (!active) return;

        setAppointments(json.appointments ?? []);
        appointmentsEverLoadedRef.current = true;
      } catch (loadError) {
        if (active && !appointmentsEverLoadedRef.current) {
          setAppointments([]);
        }
      } finally {
        if (active) {
          setAppointmentsLoading(false);
        }
      }
    }

    void loadAppointments();

    return () => {
      active = false;
    };
  }, [slug, reloadToken]);

  // Rafraichissement temps réel: re-synchronise l'espace client periodiquement
  // et quand l'onglet reprend le focus, pour refleter les changements admin
  // (tarif valide, RDV confirme/annule, compte-rendu) sans action manuelle.
  React.useEffect(() => {
    if (!slug) return undefined;

    const refresh = () => {
      if (document.visibilityState === "visible") {
        setReloadToken((value) => value + 1);
      }
    };

    const interval = window.setInterval(refresh, 20000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [slug]);

  // Garde la modale de RDV ouverte synchronisee avec la derniere version
  // recue (statut, tarif, compte-rendu admin) -> mise a jour en direct.
  React.useEffect(() => {
    setSelectedAppointment((current) => {
      if (!current) return current;
      const fresh = appointments.find((item) => item.id === current.id);
      if (!fresh) return current;
      if (
        fresh.status === current.status &&
        fresh.adminNote === current.adminNote &&
        fresh.priceStatus === current.priceStatus &&
        fresh.approvedPriceCents === current.approvedPriceCents &&
        fresh.userRating === current.userRating
      ) {
        return current;
      }
      return fresh;
    });
  }, [appointments]);

  React.useEffect(() => {
    bookingImagesRef.current = bookingImageDrafts;
  }, [bookingImageDrafts]);

  React.useEffect(() => {
    return () => {
      bookingImagesRef.current.forEach((draft) => {
        URL.revokeObjectURL(draft.previewUrl);
      });
    };
  }, []);

  React.useEffect(() => {
    let active = true;

    async function loadCommunity() {
      try {
        setCommunityLoading(true);

        const response = await fetch(`/api/client/${encodeURIComponent(slug)}/community?limit=8`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const json = (await response.json()) as PublicShowcaseResponse;
        if (!json.ok) throw new Error("invalid_payload");
        if (!active) return;

        setCommunityItems(json.items ?? []);
      } catch (loadError) {
        if (active) {
          setCommunityItems([]);
        }
      } finally {
        if (active) {
          setCommunityLoading(false);
        }
      }
    }

    void loadCommunity();

    return () => {
      active = false;
    };
  }, [slug, reloadToken]);

  // Factures (paiements regles) du client.
  React.useEffect(() => {
    let active = true;
    async function loadInvoices() {
      try {
        const response = await fetch(`/api/client/${encodeURIComponent(slug)}/invoices`);
        if (!response.ok) return;
        const json = (await response.json()) as {
          ok?: boolean;
          invoices?: Array<{
            id: number;
            number: string;
            label: string;
                  amountCents: number;
            currency: string;
            paidAt: number | null;
          }>;
        };
        if (active && json.ok && json.invoices) setInvoices(json.invoices);
      } catch {
        /* best-effort */
      }
    }
    void loadInvoices();
    return () => {
      active = false;
    };
  }, [slug, reloadToken]);

  React.useEffect(() => {
    if (!toast) return undefined;

    const timeout = window.setTimeout(() => {
      setToast(null);
    }, 2800);

    return () => window.clearTimeout(timeout);
  }, [toast]);

  function showToast(message: string) {
    setToast(message);
  }

  function dismissNotifPrompt() {
    if (slug) {
      try {
        window.sessionStorage.setItem(`bb-notif-prompt:${slug}`, "1");
      } catch {
        /* sessionStorage indisponible */
      }
    }
    setNotifPromptOpen(false);
  }

  async function handleEnablePush() {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      const result = await enableClientPush(slug);
      setPushPermission(clientPushPermission());
      if (result.ok) {
        showToast("Notifications activées.");
      } else if (result.reason === "denied") {
        showToast("Notifications refusées. Autorisez-les dans les réglages.");
      } else if (result.reason === "not_configured") {
        showToast("Notifications indisponibles pour le moment.");
      } else if (result.reason === "unsupported") {
        showToast("Notifications non supportées sur cet appareil.");
      } else {
        showToast("Impossible d'activer les notifications.");
      }
    } finally {
      setPushBusy(false);
    }
  }

  function clearBookingImages() {
    bookingImagesRef.current.forEach((draft) => {
      URL.revokeObjectURL(draft.previewUrl);
    });
    bookingImagesRef.current = [];
    setBookingImageDrafts([]);
    if (bookingImageInputRef.current) {
      bookingImageInputRef.current.value = "";
    }
  }


  function handleBookingImageSelection(event: React.ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files || []);
    if (selectedFiles.length === 0) {
      return;
    }

    const currentCount = bookingImagesRef.current.length;
    const remainingSlots = Math.max(0, 8 - currentCount);

    if (remainingSlots <= 0) {
      showToast("Maximum 8 images par demande.");
      event.target.value = "";
      return;
    }

    const imageFiles = selectedFiles.filter((file) => file.type.startsWith("image/"));
    if (imageFiles.length !== selectedFiles.length) {
      showToast("Seules les images sont acceptées.");
    }

    const allowedFiles = imageFiles.slice(0, remainingSlots);
    if (allowedFiles.length < imageFiles.length) {
      showToast("Maximum 8 images par demande.");
    }

    if (allowedFiles.length > 0) {
      const drafts = allowedFiles.map((file, index) => ({
        id: `${Date.now()}-${currentCount + index}-${file.name}`,
        file,
        previewUrl: URL.createObjectURL(file),
      }));

      setBookingImageDrafts((current) => [...current, ...drafts]);
    }

    event.target.value = "";
  }

  // ── Devis : photos + soumission ───────────────────────────────────────────
  function clearQuoteImages() {
    setQuoteImageDrafts((current) => {
      current.forEach((draft) => URL.revokeObjectURL(draft.previewUrl));
      return [];
    });
    if (quoteImageInputRef.current) {
      quoteImageInputRef.current.value = "";
    }
  }

  function removeQuoteImage(imageId: string) {
    setQuoteImageDrafts((current) => {
      const target = current.find((draft) => draft.id === imageId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return current.filter((draft) => draft.id !== imageId);
    });
  }

  function handleQuoteImageSelection(event: React.ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files || []);
    if (selectedFiles.length === 0) return;
    setQuoteImageDrafts((current) => {
      const remaining = Math.max(0, 8 - current.length);
      if (remaining <= 0) {
        showToast("Maximum 8 images par demande.");
        return current;
      }
      const imageFiles = selectedFiles
        .filter((file) => file.type.startsWith("image/"))
        .slice(0, remaining);
      const drafts = imageFiles.map((file, index) => ({
        id: `${Date.now()}-${current.length + index}-${file.name}`,
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      return [...current, ...drafts];
    });
    event.target.value = "";
  }

  async function submitQuote() {
    if (!client) return;
    if (!quoteVehicleId) {
      showToast("Choisissez le véhicule concerné.");
      return;
    }
    if (quoteServiceKeys.length === 0) {
      showToast("Choisissez au moins une prestation pour votre devis.");
      return;
    }
    if (quoteImageDrafts.length === 0) {
      setQuoteWizardStep(3);
      setQuotePhotoWarningOpen(true);
      return;
    }
    setQuoteBusy(true);
    try {
      const formData = new FormData();
      if (quoteNote.trim()) formData.set("description", quoteNote.trim());
      formData.set("serviceKeys", JSON.stringify(quoteServiceKeys));
      formData.set("vehicleId", String(quoteVehicleId));
      formData.set("vehicleConditionScore", String(quoteConditionScore));
      quoteImageDrafts.forEach((draft) => formData.append("images", draft.file));
      const response = await fetch(`/api/client/${encodeURIComponent(slug)}/quote`, {
        method: "POST",
        body: formData,
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) {
        showToast(json.error === "quote_already_exists"
          ? "Une demande de devis est déjà en cours."
          : ["image_processing_failed", "photos_required"].includes(json.error)
            ? "Ajoutez une photo lisible du véhicule et réessayez."
            : json.error === "vehicle_condition_required"
              ? "Indiquez l'état du véhicule de 0 à 10."
              : "Impossible d'envoyer la demande.");
        return;
      }
      showToast("Demande de devis envoyée !");
      clearQuoteImages();
      setQuoteNote("");
      setQuoteServiceKeys([]);
      setQuoteVehicleId(null);
      setQuoteConditionScore(5);
      setQuoteWizardStep(1);
      setQuotePhotoWarningOpen(false);
      setReloadToken((value) => value + 1);
    } catch {
      showToast("Erreur réseau pendant l'envoi.");
    } finally {
      setQuoteBusy(false);
    }
  }

  async function closeQuoteRequest() {
    setQuoteBusy(true);
    try {
      await fetch(`/api/client/${encodeURIComponent(slug)}/quote`, { method: "DELETE" });
      setReloadToken((value) => value + 1);
    } catch {
      // silencieux
    } finally {
      setQuoteBusy(false);
    }
  }


  function renderQuoteModal() {
    if (!quoteModalOpen || !client) return null;
    const quote = data?.quoteRequest ?? null;
    const priceCents = quote?.amountDueCents ?? quote?.estimatedPriceCents ?? 0;
    const quoteStepLabels = ["Prestations", "État", "Détails & photos", "Récapitulatif"];
    const selectedQuoteVehicle = vehicles.find((vehicle) => vehicle.id === quoteVehicleId) ?? null;
    const selectedQuoteServices = (data?.serviceCatalog ?? SERVICE_CATALOG).filter((service) =>
      quoteServiceKeys.includes(service.key),
    );

    function continueQuoteFromServices() {
      if (!quoteVehicleId) {
        showToast("Choisissez le véhicule concerné.");
        return;
      }
      if (quoteServiceKeys.length === 0) {
        showToast("Choisissez au moins une prestation pour votre devis.");
        return;
      }
      setQuoteWizardStep(2);
    }

    function continueQuoteToSummary() {
      if (quoteImageDrafts.length === 0) {
        setQuotePhotoWarningOpen(true);
        return;
      }
      setQuoteWizardStep(4);
    }

    return (
      <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4">
        <div
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          onClick={() => setQuoteModalOpen(false)}
        />
        <div className="client-quote-panel relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-white/12 bg-[var(--bb-glass-solid-2)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.6)] sm:rounded-3xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="bb-eyebrow">Devis</p>
              <h3 className="mt-1 text-xl font-semibold text-white">
                {quote
                  ? quote.status === "answered" || quote.status === "accepted" || quote.status === "paid"
                    ? quote.status === "paid" ? "Devis payé" : "Votre devis"
                    : "Demande envoyée"
                  : "Obtenir un devis"}
              </h3>
            </div>
            <button
              aria-label="Fermer"
              className="bb-icon-btn"
              onClick={() => setQuoteModalOpen(false)}
              type="button"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {!quote && (
            <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <p className="bb-eyebrow">Étape {quoteWizardStep} sur 4</p>
                <p className="text-xs font-bold text-accentSoft">{quoteStepLabels[quoteWizardStep - 1]}</p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--bb-accent),var(--bb-accent-strong))] transition-all" style={{ width: `${quoteWizardStep * 25}%` }} />
              </div>
            </div>
          )}

          {quote?.status === "answered" || quote?.status === "accepted" || quote?.status === "paid" ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-2xl border border-accent/35 bg-accent/[0.08] p-5 text-center">
                <p className="text-sm text-white/70">
                  {quote.status === "paid" ? "Montant payé" : "Montant exact du devis"}
                </p>
                <p className="mt-2 text-4xl font-bold text-accent">
                  {formatMoneyCents(priceCents)}
                </p>
                {!!quote.discountCents && (
                  <div className="mt-3 flex items-center justify-center gap-2 text-xs font-bold text-emerald-200">
                    <Gift className="h-4 w-4" />
                    <span>
                      Remise parrainage de {quote.discountPercent} % appliquée · prix initial {formatMoneyCents(quote.estimatedPriceCents || 0)}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-accent/25 bg-accent/10 text-accent"><CarFront className="h-5 w-5" /></span>
                <div className="min-w-0"><p className="bb-eyebrow">Véhicule</p><p className="mt-1 truncate text-sm font-bold text-white">{quote.vehicle?.model || quote.vehicle?.label || "Véhicule renseigné"}{quote.vehicle?.plate ? ` · ${quote.vehicle.plate}` : ""}</p></div>
              </div>

              {quote.serviceItems.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="bb-eyebrow mb-2">Prestations incluses</p>
                  <ul className="space-y-1.5 text-sm text-white/70">
                    {quote.serviceItems.map((service) => (
                      <li className="flex items-start gap-2" key={service.key}>
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                        {service.label}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {quote.adminComment && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="bb-eyebrow mb-1">Note de Bryan Cars</p>
                  <p className="text-sm leading-6 text-white/70">{quote.adminComment}</p>
                </div>
              )}

              {(quote.status === "answered" || quote.status === "accepted") && refusingQuote ? (
                <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 space-y-3">
                  <h4 className="text-xs font-bold text-white uppercase">Pourquoi souhaitez-vous refuser ce devis ?</h4>
                  <div className="space-y-2">
                    {[
                      { id: "trop_cher", label: "Tarif trop élevé / Hors budget" },
                      { id: "delai_incompatible", label: "Délai ou indisponibilité" },
                      { id: "autre_prestataire", label: "Choix d'un autre prestataire" },
                      { id: "changement_avis", label: "Changement d'avis" },
                      { id: "autre", label: "Autre raison" },
                    ].map((opt) => (
                      <label key={opt.id} className="flex items-center gap-2.5 p-2.5 rounded-xl border border-white/10 bg-black/40 cursor-pointer hover:border-white/20">
                        <input
                          type="radio"
                          name="refusalReason"
                          value={opt.id}
                          checked={refusalReason === opt.id}
                          onChange={(e) => setRefusalReason(e.target.value)}
                          className="accent-[#e8c98a]"
                        />
                        <span className="text-xs font-semibold text-white">{opt.label}</span>
                      </label>
                    ))}
                  </div>

                  <textarea
                    placeholder="Précision ou commentaire (optionnel)..."
                    value={refusalComment}
                    onChange={(e) => setRefusalComment(e.target.value)}
                    className="w-full p-3 bg-black/60 border border-white/15 rounded-xl text-xs text-white resize-none h-16 focus:border-[#e8c98a] focus:outline-none"
                  />

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => setRefusingQuote(false)}
                      className="py-2.5 border border-white/20 text-white font-bold text-xs rounded-xl cursor-pointer"
                      type="button"
                    >
                      Retour
                    </button>
                    <button
                      onClick={async () => {
                        setQuoteBusy(true);
                        try {
                          const targetSlug = slug || client?.slug || client?.cardCode;
                          const res = await fetch(`/api/client/${targetSlug}/quote/refuse`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ refusalReason, refusalComment }),
                          });
                          const json = await res.json().catch(() => ({}));
                          if (json.ok) {
                            setRefusingQuote(false);
                            setQuoteModalOpen(false);
                            setReloadToken((t) => t + 1);
                            showToast("Devis refusé. Merci pour votre retour !");
                          }
                        } catch {
                          /* best-effort */
                        } finally {
                          setQuoteBusy(false);
                        }
                      }}
                      disabled={quoteBusy}
                      className="py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl cursor-pointer disabled:opacity-50"
                      type="button"
                    >
                      Confirmer le refus
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <button
                    className="bb-button-brand w-full justify-center py-3.5 cursor-pointer"
                    disabled={quoteBusy}
                    onClick={() => {
                      if (quote.status === "paid" || quote.paymentStatus === "paid") {
                        setQuoteModalOpen(false);
                        navigateView("booking");
                        return;
                      }
                      void startQuoteCheckout();
                    }}
                    type="button"
                  >
                    {quote.status === "paid" ? <CalendarClock className="mr-2 h-4 w-4" /> : <CreditCard className="mr-2 h-4 w-4" />}
                    {quote.status === "paid"
                      ? "Choisir mon créneau"
                      : quote.paymentStatus === "pending"
                        ? `Reprendre le paiement, ${formatMoneyCents(priceCents)}`
                        : `Payer ${formatMoneyCents(priceCents)}`}
                  </button>

                  {(quote.status === "answered" || quote.status === "accepted") && quote.paymentStatus !== "pending" && <button
                    className="w-full py-3 border border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 font-bold text-xs uppercase tracking-wider rounded-xl cursor-pointer transition-colors"
                    onClick={() => setRefusingQuote(true)}
                    type="button"
                  >
                    Refuser ce devis
                  </button>}
                </>
              )}

            </div>
          ) : quote ? (
            <div className="mt-5 space-y-4">
              <div className="flex items-start gap-3 rounded-2xl border border-amber-300/25 bg-amber-300/[0.07] p-4">
                <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-amber-200" />
                <p className="text-sm leading-6 text-white/75">
                  Votre demande a bien été envoyée. Bryan Cars vous renverra une
                  estimation personnalisée en euros — vous serez notifié ici et par e-mail.
                </p>
              </div>
              {quote.description && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="bb-eyebrow mb-1">Votre description</p>
                  <p className="text-sm leading-6 text-white/70">{quote.description}</p>
                </div>
              )}
              {quote.vehicleConditionScore != null && (
                <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                  <span className="text-xs text-white/45">État annoncé du véhicule</span>
                  <span className="text-sm font-black text-accentSoft">{quote.vehicleConditionScore}/10</span>
                </div>
              )}
              {quote.serviceItems.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="bb-eyebrow mb-2">Prestations demandées</p>
                  <ul className="space-y-1.5 text-sm text-white/70">
                    {quote.serviceItems.map((service) => (
                      <li className="flex items-start gap-2" key={service.key}>
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                        {service.label}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {quote.photos.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {quote.photos.map((url) => (
                    <img
                      alt=""
                      className="aspect-square w-full rounded-xl border border-white/10 object-cover"
                      key={url}
                      src={url}
                    />
                  ))}
                </div>
              )}
              <button
                className="bb-button-ghost w-full justify-center"
                disabled={quoteBusy}
                onClick={() => void closeQuoteRequest()}
                type="button"
              >
                Annuler ma demande
              </button>
            </div>
          ) : (
            <JourneyStep step={quoteWizardStep}>
              <div>
                <p className="bb-eyebrow">{quoteStepLabels[quoteWizardStep - 1]}</p>
                <h4 tabIndex={-1} className="bb-display mt-2 text-2xl font-black text-white">
                  {quoteWizardStep === 1
                    ? "Composez votre demande"
                    : quoteWizardStep === 2
                      ? "Évaluez l'état du véhicule"
                      : quoteWizardStep === 3
                        ? "Ajoutez les détails utiles"
                        : "Vérifiez votre demande"}
                </h4>
                <p className="mt-2 text-sm leading-6 text-white/55">
                  {quoteWizardStep === 1
                    ? "Choisissez le véhicule concerné puis les prestations souhaitées."
                    : quoteWizardStep === 2
                      ? "Cette indication aide l'atelier à anticiper le niveau de travail."
                      : quoteWizardStep === 3
                        ? "Au moins une photo est obligatoire. Montrez les zones à traiter ; la description reste libre."
                        : "Relisez les informations avant de transmettre gratuitement votre demande."}
                </p>
              </div>

              {quoteWizardStep === 1 && (
                <div className="space-y-4">
                  {vehicles.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-accent/30 bg-accent/[0.06] p-5 text-center">
                      <CarFront className="mx-auto h-9 w-9 text-accent" />
                      <p className="mt-3 text-sm font-bold text-white">Ajoutez d&apos;abord votre véhicule</p>
                      <button className="bb-button-brand mt-4 justify-center" onClick={() => { setQuoteModalOpen(false); setGarageTab("add"); navigateView("vehicles"); }} type="button"><Plus className="mr-2 h-4 w-4" />Ajouter un véhicule</button>
                    </div>
                  ) : (
                    <div>
                      <p className="mb-2 text-sm font-semibold text-white">Véhicule concerné</p>
                      <div className="grid gap-2">
                        {vehicles.map((vehicle) => (
                          <button className={cn("flex items-center gap-3 rounded-2xl border p-3 text-left transition", quoteVehicleId === vehicle.id ? "border-accent/55 bg-accent/12" : "border-white/10 bg-white/[0.03]")} key={vehicle.id} onClick={() => setQuoteVehicleId(vehicle.id)} type="button">
                            <span className="grid h-12 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-black/25 text-accent">{vehicle.imageUrl ? <img alt="" className="h-full w-full object-cover" src={vehicle.imageUrl} /> : <CarFront className="h-6 w-6" />}</span>
                            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-white">{vehicle.model || vehicle.label || "Véhicule"}</span><span className="mt-1 block text-xs text-white/45">{vehicle.plate || "Plaque non renseignée"}</span></span>
                            {quoteVehicleId === vehicle.id && <CheckCircle2 className="h-5 w-5 text-accent" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <ServicePicker
                    allowFounder={client.isFounder}
                    catalog={data?.serviceCatalog ?? SERVICE_CATALOG}
                    categories={data?.serviceCategories ?? SERVICE_CATEGORIES}
                    onChange={setQuoteServiceKeys}
                    selectedKeys={quoteServiceKeys}
                  />
                  <button className="bb-button-brand w-full justify-center py-3.5" onClick={continueQuoteFromServices} type="button">
                    Suivant · État du véhicule
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </button>
                </div>
              )}

              {quoteWizardStep === 2 && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-white">État actuel du véhicule</p>
                        <p className="mt-1 text-xs leading-5 text-white/45">0 = très dégradé · 10 = très propre</p>
                      </div>
                      <span className="bb-pill shrink-0 border-accent/30 bg-accent/12 text-accentSoft">{quoteConditionScore}/10</span>
                    </div>
                    <input
                      aria-label="État du véhicule sur 10"
                      className="mt-6 h-2 w-full cursor-pointer accent-[var(--bb-accent)]"
                      max="10"
                      min="0"
                      onChange={(event) => setQuoteConditionScore(Number(event.target.value))}
                      step="1"
                      type="range"
                      value={quoteConditionScore}
                    />
                    <div className="mt-3 flex justify-between text-[10px] font-bold uppercase tracking-[0.1em] text-white/30">
                      <span>Très dégradé</span><span>Très propre</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-[auto_1fr] gap-2">
                    <button className="bb-button-ghost justify-center" onClick={() => setQuoteWizardStep(1)} type="button">Retour</button>
                    <button className="bb-button-brand justify-center" onClick={() => setQuoteWizardStep(3)} type="button">Suivant · Détails <ArrowRight className="ml-2 h-4 w-4" /></button>
                  </div>
                </div>
              )}

              {quoteWizardStep === 3 && (
                <div className="space-y-4">
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-white">Description de l&apos;état et de votre besoin</span>
                    <textarea
                      className="bb-textarea"
                      maxLength={600}
                      onChange={(event) => setQuoteNote(event.target.value)}
                      placeholder="Ex : taches sur les sièges, rayures légères, odeur persistante..."
                      value={quoteNote}
                    />
                  </label>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">Photos du véhicule · obligatoire</p>
                        <p className="mt-1 text-xs text-white/45">Au moins 1 photo nette · jusqu’à 8 photos</p>
                      </div>
                      <span className="bb-pill border-accent/25 bg-accent/12 text-accent">{quoteImageDrafts.length}/8</span>
                    </div>
                    <input accept="image/*" className="hidden" multiple onChange={handleQuoteImageSelection} ref={quoteImageInputRef} type="file" />
                    <div className="flex flex-wrap gap-2">
                      <button className="bb-button-ghost" onClick={() => quoteImageInputRef.current?.click()} type="button"><Plus className="mr-1.5 h-4 w-4" />Ajouter des photos</button>
                      {quoteImageDrafts.length > 0 && <button className="bb-button-ghost" onClick={clearQuoteImages} type="button">Tout retirer</button>}
                    </div>
                    {quoteImageDrafts.length > 0 && (
                      <div className="mt-3 grid grid-cols-4 gap-2">
                        {quoteImageDrafts.map((draft) => (
                          <div className="relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-black/30" key={draft.id}>
                            <img alt="Aperçu du véhicule" className="h-full w-full object-cover" src={draft.previewUrl} />
                            <button aria-label="Retirer la photo" className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-white" onClick={() => removeQuoteImage(draft.id)} type="button"><X className="h-3.5 w-3.5" /></button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-[auto_1fr] gap-2">
                    <button className="bb-button-ghost justify-center" onClick={() => setQuoteWizardStep(2)} type="button">Retour</button>
                    <button className="bb-button-brand justify-center" onClick={continueQuoteToSummary} type="button">Voir le récapitulatif <ArrowRight className="ml-2 h-4 w-4" /></button>
                  </div>
                </div>
              )}

              {quoteWizardStep === 4 && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <p className="bb-eyebrow">Véhicule</p>
                    <div className="mt-2 flex items-center gap-3">
                      <span className="grid h-11 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-black/25 text-accent">{selectedQuoteVehicle?.imageUrl ? <img alt="" className="h-full w-full object-cover" src={selectedQuoteVehicle.imageUrl} /> : <CarFront className="h-5 w-5" />}</span>
                      <div><p className="text-sm font-bold text-white">{selectedQuoteVehicle?.model || selectedQuoteVehicle?.label || "Véhicule"}</p><p className="mt-0.5 text-xs text-white/45">{selectedQuoteVehicle?.plate || "Plaque non renseignée"} · État {quoteConditionScore}/10</p></div>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <p className="bb-eyebrow">Prestations · {selectedQuoteServices.length}</p>
                    <ul className="mt-3 space-y-2">
                      {selectedQuoteServices.map((service) => <li className="flex items-start gap-2 text-sm text-white/75" key={service.key}><Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{service.label}</li>)}
                    </ul>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"><p className="bb-eyebrow">Description</p><p className="mt-2 text-sm leading-6 text-white/65">{quoteNote.trim() || "Aucune précision ajoutée"}</p></div>
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"><p className="bb-eyebrow">Photos</p><p className="mt-2 text-sm font-bold text-white">{quoteImageDrafts.length > 0 ? `${quoteImageDrafts.length} photo${quoteImageDrafts.length > 1 ? "s" : ""} ajoutée${quoteImageDrafts.length > 1 ? "s" : ""}` : "Aucune photo"}</p><p className="mt-1 text-xs text-white/45">Le prix sera fixé par l&apos;atelier après étude.</p></div>
                  </div>
                  <div className="grid grid-cols-[auto_1fr] gap-2">
                    <button className="bb-button-ghost justify-center" disabled={quoteBusy} onClick={() => setQuoteWizardStep(3)} type="button">Retour</button>
                    <button className="bb-button-brand justify-center py-3.5" disabled={quoteBusy} onClick={() => void submitQuote()} type="button">{quoteBusy ? "Envoi..." : "Confirmer ma demande"}</button>
                  </div>
                </div>
              )}
            </JourneyStep>
          )}
        </div>
        <PhotoRecommendationDialog
          onAddPhotos={() => {
            setQuotePhotoWarningOpen(false);
            window.setTimeout(() => quoteImageInputRef.current?.click(), 0);
          }}
          onClose={() => setQuotePhotoWarningOpen(false)}
          open={quotePhotoWarningOpen}
        />
      </div>
    );
  }

  const client = data?.client ?? null;
  const vehicles = data?.vehicles ?? [];
  const rewardCatalog = data?.rewardCatalog ?? [];
  const rewardRedemptions = data?.rewardRedemptions ?? [];
  const paymentsReady = data?.paymentsReady ?? false;
  const subscriptions = data?.subscriptions ?? [];

  const accountTheme = client?.clientType === "pro" ? "pro" : null;
  React.useEffect(() => {
    if (!accountTheme) return undefined;
    document.documentElement.setAttribute("data-theme", accountTheme);
    return () => document.documentElement.removeAttribute("data-theme");
  }, [accountTheme]);

  // Re-synchronise l'abonnement push si la permission a deja ete accordee, et
  // revalide l'etat reel cote serveur. Se relance a chaque retour au premier
  // plan (pas seulement a l'ouverture) : sur mobile l'app reste souvent
  // "ouverte" en arriere-plan des jours sans jamais se recharger, et l'abonnement
  // peut avoir ete reassigne entre-temps (meme appareil utilise pour l'admin).
  React.useEffect(() => {
    if (!slug) return undefined;
    const resync = () => {
      if (document.visibilityState !== "visible") return;
      if (clientPushPermission() === "granted") {
        void enableClientPush(slug).then((result) => {
          setPushPermission(clientPushPermission());
          if (!result.ok) setPushServerSubscribed(false);
        });
      }
      void checkClientPushServerStatus(slug).then((subscribed) => {
        setPushServerSubscribed(subscribed);
      });
    };
    resync();
    window.addEventListener("focus", resync);
    document.addEventListener("visibilitychange", resync);
    return () => {
      window.removeEventListener("focus", resync);
      document.removeEventListener("visibilitychange", resync);
    };
  }, [slug]);

  // Une fois l'application installee et lancee (mode standalone), propose une
  // seule fois d'activer les notifications (tant que l'utilisateur n'a pas choisi).
  React.useEffect(() => {
    if (!slug || !clientPushSupported() || clientPushPermission() !== "default") return;
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (!standalone) return;
    try {
      if (window.sessionStorage.getItem(`bb-notif-prompt:${slug}`)) return;
    } catch {
      /* sessionStorage indisponible */
    }
    setNotifPromptOpen(true);
  }, [slug]);

  // Ouvre automatiquement la modale d'un rendez-vous transmis via ?appointmentId=N.
  React.useEffect(() => {
    if (!appointmentIdParam || appointmentsLoading || selectedAppointment) return;
    const targetId = Number(appointmentIdParam);
    if (lastOpenedAppointmentIdRef.current === targetId) return;
    const found = appointments.find((a) => a.id === targetId);
    if (!found) return;
    lastOpenedAppointmentIdRef.current = targetId;
    void openAppointmentModal(found);
  // openAppointmentModal est stable (definie dans le meme composant, pas de deps changeantes)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointmentIdParam, appointments, appointmentsLoading, selectedAppointment]);

  // Lien "?review=1" (mail/notif de demande d'avis): defile jusqu'a la section avis.
  React.useEffect(() => {
    if (!reviewParam || !selectedAppointment) return;
    const timer = window.setTimeout(() => {
      reviewSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [reviewParam, selectedAppointment]);

  const month = data?.month ?? null;
  const monthDays = month?.days ?? [];
  React.useEffect(() => {
    const currentVehicles = data?.vehicles ?? [];

    if (currentVehicles.length === 0) {
      setActiveVehicleId(null);
      return;
    }

    const stillExists = currentVehicles.some((vehicle) => vehicle.id === activeVehicleId);
    if (stillExists) return;

    const primary = currentVehicles.find((vehicle) => vehicle.isPrimary) ?? currentVehicles[0];
    setActiveVehicleId(primary.id);
  }, [activeVehicleId, data?.vehicles]);



  const upcomingAppointment = React.useMemo(() => nextAppointment(appointments), [appointments]);
  const freeSlot = React.useMemo(() => nextFreeSlot(monthDays), [monthDays]);

  // Rendez-vous en attente d'une action tarif du client (accepter / recharger).
  const pricePendingAppointment = React.useMemo(
    () =>
      appointments.find(
        (a) =>
          a.priceStatus === "waiting_client_approval" || a.priceStatus === "waiting_payment",
      ) ?? null,
    [appointments],
  );

  // Rendez-vous en attente de photos demandees par l'admin (avant le tarif).
  const photosPendingAppointment = React.useMemo(
    () => appointments.find((a) => a.priceStatus === "waiting_photos") ?? null,
    [appointments],
  );

  const sortedAppointments = React.useMemo(() => {
    const next = [...appointments];
    next.sort(
      (left, right) => appointmentDateTime(right).getTime() - appointmentDateTime(left).getTime(),
    );
    return next;
  }, [appointments]);

  const filteredHistoryAppointments = React.useMemo(() => {
    const visible = sortedAppointments.filter(
      (appointment) => appointment.status !== "cancelled",
    );
    if (historyFilter === "all") return visible;
    return visible.filter((appointment) => appointment.status === historyFilter);
  }, [sortedAppointments, historyFilter]);

  const activeVehicle = React.useMemo(
    () =>
      vehicles.find((vehicle) => vehicle.id === activeVehicleId) ??
      vehicles.find((vehicle) => vehicle.isPrimary) ??
      vehicles[0] ??
      null,
    [activeVehicleId, vehicles],
  );

  React.useEffect(() => {
    if (
      !selectedAppointment &&
      !lightboxUrl &&
      !vehicleModalOpen &&
      !contactModalOpen
    ) {
      return undefined;
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;

      if (lightboxUrl) {
        setLightboxUrl(null);
        return;
      }

      if (selectedAppointment) {
        closeAppointmentModal();
        return;
      }

      if (vehicleModalOpen) {
        closeVehicleModal();
        return;
      }

      if (contactModalOpen) {
        setContactModalOpen(false);
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [contactModalOpen, lightboxUrl, selectedAppointment, vehicleModalOpen]);

  function openLightbox(images: LightboxImage[], url: string) {
    setLightboxImages(images);
    setLightboxUrl(url);
  }

  // Changement d'onglet : on repart toujours du haut de la page.
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [requestedView]);

  function portalHref(view: PortalView, targetMonth?: string) {
    const params = new URLSearchParams();
    if (view !== "home") params.set("view", view);
    if (targetMonth) params.set("m", targetMonth);
    const search = params.toString();
    return `/card/${encodeURIComponent(slug)}${search ? `?${search}` : ""}`;
  }

  function navigateView(view: PortalView) {
    navigate(portalHref(view));
  }





  async function openAppointmentModal(appointment: ClientAppointment) {
    setSelectedAppointment(appointment);
    setReviewRating(appointment.userRating ?? 0);
    setReviewText(appointment.userReview ?? "");
    setAppointmentPhotosLoading(true);

    try {
      const response = await fetch(
        `/api/client/${encodeURIComponent(slug)}/appointments/${appointment.id}/photos`,
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const json = (await response.json()) as AppointmentPhotosResponse;
      if (!json.ok) throw new Error("invalid_payload");

      setAppointmentPhotos(json.photos ?? []);
    } catch (loadError) {
      setAppointmentPhotos([]);
    } finally {
      setAppointmentPhotosLoading(false);
    }
  }

  function closeAppointmentModal() {
    setSelectedAppointment(null);
    setAppointmentPhotos([]);
    setLightboxUrl(null);
  }




  async function startQuoteCheckout() {
    const quote = data?.quoteRequest;
    if (!quote || quoteBusy) return;
    setQuoteBusy(true);
    try {
      const response = await fetch(`/api/client/${encodeURIComponent(slug)}/quote/checkout`, {
        method: "POST",
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) {
        showToast(
          json.error === "sumup_not_ready"
            ? "Le paiement SumUp n'est pas disponible pour le moment."
            : "Impossible de préparer le paiement du devis.",
        );
        return;
      }
      if (json.alreadyPaid) {
        setQuoteModalOpen(false);
        setReloadToken((value) => value + 1);
        navigateView("booking");
        return;
      }
      if (json.hostedCheckoutUrl) {
        window.location.assign(json.hostedCheckoutUrl as string);
        return;
      }
      showToast("Lien de paiement indisponible.");
    } catch {
      showToast("Erreur réseau pendant la préparation du paiement.");
    } finally {
      setQuoteBusy(false);
    }
  }

  function openVehicleEdit(vehicle: ClientVehicle) {
    setVehicleModalMode("edit");
    setVehicleEditingId(vehicle.id);
    setVehicleDraft({
      label: vehicle.label ?? "",
      model: vehicle.model ?? "",
      plate: vehicle.plate ?? "",
      imageFile: null,
      imagePreviewUrl: vehicle.imageUrl,
    });
    setVehicleModalOpen(true);
  }

  function closeVehicleModal() {
    if (savingVehicle) return;
    if (vehicleDraft.imageFile && vehicleDraft.imagePreviewUrl) {
      URL.revokeObjectURL(vehicleDraft.imagePreviewUrl);
    }
    setVehicleModalOpen(false);
    setVehicleEditingId(null);
    setVehicleDraft({
      label: "",
      model: "",
      plate: "",
      imageFile: null,
      imagePreviewUrl: null,
    });
  }

  async function saveVehicle() {
    setSavingVehicle(true);

    try {
      const creating = vehicleModalMode === "create";
      const targetId = vehicleEditingId;
      const response = await fetch(
        creating
          ? `/api/client/${encodeURIComponent(slug)}/vehicles`
          : `/api/client/${encodeURIComponent(slug)}/vehicles/${targetId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label: vehicleDraft.label,
            model: vehicleDraft.model,
            plate: vehicleDraft.plate,
            isPrimary: creating ? vehicles.length === 0 : undefined,
          }),
        },
      );

      let json = (await response.json()) as VehiclesResponse;
      if (!response.ok || !json.ok || !json.vehicles) {
        showToast(json.error === "vehicle_has_subscription"
          ? "Ce véhicule a un abonnement en cours. Contactez l'atelier pour changer son modèle ou sa plaque."
          : "Impossible d'enregistrer ce véhicule.");
        return;
      }

      const savedVehicleId = json.vehicle?.id ?? targetId;
      if (vehicleDraft.imageFile && savedVehicleId) {
        const photoData = new FormData();
        photoData.set("image", vehicleDraft.imageFile);
        const photoResponse = await fetch(
          `/api/client/${encodeURIComponent(slug)}/vehicles/${savedVehicleId}/photo`,
          { method: "POST", body: photoData },
        );
        const photoJson = (await photoResponse.json()) as VehiclesResponse;
        if (!photoResponse.ok || !photoJson.ok || !photoJson.vehicles) {
          showToast("Véhicule enregistré, mais la photo n'a pas pu être ajoutée.");
        } else {
          json = photoJson;
        }
      }

      setData((current) =>
        current
          ? {
              ...current,
              vehicles: json.vehicles,
            }
          : current,
      );

      const focusVehicle =
        json.vehicle?.id ??
        (targetId ? json.vehicles.find((vehicle) => vehicle.id === targetId)?.id : null) ??
        json.vehicles[0]?.id ??
        null;

      setActiveVehicleId(focusVehicle);
      closeVehicleModal();
      setGarageTab("vehicles");
      showToast(creating ? "Véhicule ajoute." : "Véhicule mis à jour.");
      setReloadToken((value) => value + 1);
    } catch (saveError) {
      showToast("Erreur réseau pendant la sauvegarde du véhicule.");
    } finally {
      setSavingVehicle(false);
    }
  }

  async function deleteVehicle(vehicleId: number) {
    if (!window.confirm("Retirer ce véhicule de votre garage ?")) return;
    setDeletingVehicleId(vehicleId);

    try {
      const response = await fetch(`/api/client/${encodeURIComponent(slug)}/vehicles/${vehicleId}`, {
        method: "DELETE",
      });
      const json = (await response.json()) as VehiclesResponse;
      if (!response.ok || !json.ok || !json.vehicles) {
        showToast(json.error === "vehicle_has_subscription"
          ? "Ce véhicule a un abonnement en cours, il ne peut pas être retiré."
          : "Impossible de supprimer ce véhicule.");
        return;
      }

      setData((current) =>
        current
          ? {
              ...current,
              vehicles: json.vehicles,
            }
          : current,
      );
      if (activeVehicleId === vehicleId) {
        setActiveVehicleId(json.vehicles[0]?.id ?? null);
      }
      showToast("Véhicule retiré.");
      setReloadToken((value) => value + 1);
    } catch (saveError) {
      showToast("Erreur réseau pendant la suppression du véhicule.");
    } finally {
      setDeletingVehicleId(null);
    }
  }


  async function redeemReward(reward: RewardCatalogItem) {
    setRedeemingRewardKey(reward.key);

    try {
      const response = await fetch(`/api/client/${encodeURIComponent(slug)}/rewards/redeem`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardKey: reward.key }),
      });

      const json = (await response.json()) as RewardRedeemResponse;
      if (!response.ok || !json.ok) {
        showToast("Impossible d'utiliser vos BC'Coins pour le moment.");
        return;
      }

      setData((current) =>
        current && current.client
          ? {
              ...current,
              client: {
                ...current.client,
                bcPoints: json.bcPoints,
              },
              rewardRedemptions: json.rewardRedemptions,
            }
          : current,
      );
      showToast("Demande envoyée à Bryan Cars. L'équipe reprend contact avec vous.");
    } catch (saveError) {
      showToast("Erreur réseau pendant l'utilisation des BC'Coins.");
    } finally {
      setRedeemingRewardKey(null);
    }
  }




  async function openReviewBoxFlow() {
    // Consommation explicite de la box: uniquement quand le client clique sur
    // "Ouvrir ma box". Tant qu'elle n'est pas ouverte, elle reste disponible.
    if (clientData.reviewBoxOpenedAt) {
      return;
    }
    unlockAudio();

    setReviewBoxBusy(true);
    try {
      const response = await fetch(`/api/client/${encodeURIComponent(slug)}/review-box/open`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = (await response.json()) as {
        ok?: boolean;
        error?: string;
        reward?: { key: string; label: string };
        tiers?: Array<{ key: string; label: string; proba: number }>;
        deliveryAppointment?: { date: string; slot: string } | null;
        client?: ApiClient;
      };
      if (response.status === 409) {
        showToast("Tu as déjà ouvert ta box.");
        return;
      }
      if (!response.ok || !json.ok || !json.reward || !json.tiers) {
        showToast("Impossible d'ouvrir la box pour le moment.");
        return;
      }
      if (json.client) {
        setData((current) => (current ? { ...current, client: json.client as ApiClient } : current));
      }
      setReviewBoxDeliveryNote(buildGoodieDeliveryNote(json.deliveryAppointment));
      setReviewBoxResult({
        reward: { tier: json.reward.key, label: json.reward.label, bc: 0 },
        tiers: json.tiers.map((tier) => ({
          key: tier.key,
          label: tier.label,
          proba: tier.proba,
          bc: 0,
        })),
      });
      setReviewBoxOpen(true);
    } catch (_error) {
      showToast("Erreur réseau pendant l'ouverture de la box.");
    } finally {
      setReviewBoxBusy(false);
    }
  }

  function renderSocialSection() {
    const socials = [
      { label: "Instagram", href: INSTAGRAM_URL },
      { label: "TikTok", href: TIKTOK_URL },
      { label: "Facebook", href: FACEBOOK_URL },
    ];
    const boxDone = !!clientData.reviewBoxOpenedAt;
    return (
      <article className="bb-surface bb-rise p-5 md:p-6">
        <div className="bb-section-head">
          <div>
            <p className="bb-eyebrow">Réseaux &amp; avis</p>
            <h2 className="bb-display mt-2 text-2xl font-semibold text-white">Suivez Bryan Cars</h2>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {socials.map((social) => (
            <a
              className="bb-hairline bb-hover-lift flex items-center justify-between p-4"
              href={social.href}
              key={social.label}
              rel="noreferrer"
              target="_blank"
            >
              <span className="text-sm font-semibold text-white">{social.label}</span>
              <ArrowRight className="h-4 w-4 text-accent" />
            </a>
          ))}
        </div>

        <div className="mt-4 rounded-[18px] border border-accent/30 bg-accent/[0.06] p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-accent/35 bg-accent/12 text-accent">
              <Gift className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-white">
                {boxDone
                  ? "Merci pour votre avis !"
                  : "Laissez un avis Google, puis ouvrez votre box"}
              </p>
              <p className="mt-1 text-sm leading-6 text-white/65">
                {boxDone
                  ? "Votre box a déjà été ouverte (une seule par compte)."
                  : "Laissez votre avis, puis ouvrez votre box surprise. Elle vous attend ici tant que vous ne l'avez pas ouverte — une seule par compte."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  className="bb-button-ghost"
                  href={GOOGLE_REVIEWS_URL}
                  rel="noreferrer"
                  target="_blank"
                >
                  <Star className="mr-2 h-4 w-4" />
                  Laisser un avis Google
                </a>
                {!boxDone && (
                  <button
                    className="bb-button-brand"
                    disabled={reviewBoxBusy}
                    onClick={() => {
                      void openReviewBoxFlow();
                    }}
                    type="button"
                  >
                    <Gift className="mr-2 h-4 w-4" />
                    {reviewBoxBusy ? "Ouverture..." : "Ouvrir ma box"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  }

  // Envoie le nombre de tickets au serveur. La 1re fois cree la participation
  // (et ouvre la box de consolation); ensuite, ca ne fait que mettre a jour le
  // compteur de tickets (cosmetique). Les boutons d'action sont desactives
  // pendant l'appel, ce qui evite les appels concurrents.
  async function participateEvent(ticketCount: number) {
    const activeEvent = data?.event;
    if (!activeEvent) return;
    unlockAudio();
    setParticipateBusy(true);
    try {
      const response = await fetch(
        `/api/client/${encodeURIComponent(slug)}/event/${activeEvent.id}/participate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tickets: ticketCount }),
        },
      );
      const json = (await response.json()) as {
        ok?: boolean;
        created?: boolean;
        tickets?: number;
        consolation?: { key: string; label: string } | null;
        tiers?: Array<{ key: string; label: string; proba: number }>;
        deliveryAppointment?: { date: string; slot: string } | null;
      };
      if (!response.ok || !json.ok) {
        showToast("Participation impossible pour le moment.");
        return;
      }
      // Mises a jour suivantes (tickets en plus): rien a afficher.
      if (!json.created) {
        return;
      }
      showToast("Participation confirmée. Bonne chance !");
      if (json.consolation && json.tiers) {
        setEventBoxDeliveryNote(buildGoodieDeliveryNote(json.deliveryAppointment));
        setEventBoxResult({
          reward: { tier: json.consolation.key, label: json.consolation.label, bc: 0 },
          tiers: json.tiers.map((tier) => ({
            key: tier.key,
            label: tier.label,
            proba: tier.proba,
            bc: 0,
          })),
        });
        setEventBoxOpen(true);
      }
      setReloadToken((value) => value + 1);
    } catch (_error) {
      showToast("Erreur réseau pendant la participation.");
    } finally {
      setParticipateBusy(false);
    }
  }

  function renderEventTeaser() {
    const activeEvent = data?.event;
    if (!activeEvent) return null;

    return (
      <div className="bb-event-glow bb-rise rounded-[18px]">
        <div
          className="relative z-[2] flex cursor-pointer flex-wrap items-center justify-between gap-4 p-4 md:p-5"
          onClick={() => setEventModalOpen(true)}
        >
          <div className="min-w-0">
            <p className="bb-eyebrow flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Événement
            </p>
            <h3 className="bb-display mt-1 text-xl font-bold leading-tight text-white md:text-2xl">
              {activeEvent.title}
            </h3>
            {activeEvent.prizeKind === "text" && activeEvent.prizeText && (
              <p className="mt-1 text-sm text-white/70">
                À gagner :{" "}
                <span className="font-semibold text-accentSoft">{activeEvent.prizeText}</span>
              </p>
            )}
          </div>
          {activeEvent.participated ? (
            <button
              className="bb-button-ghost shrink-0"
              onClick={() => setEventModalOpen(true)}
              type="button"
            >
              <CheckCircle2 className="mr-1.5 h-4 w-4 text-emerald-200" />
              Gagner plus de tickets
            </button>
          ) : (
            <button
              className="bb-button-brand shrink-0"
              onClick={() => setEventModalOpen(true)}
              type="button"
            >
              Ouvrir l'événement
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  function renderEventModal() {
    const activeEvent = data?.event;
    if (!activeEvent || !eventModalOpen) return null;

    const ticketActions = [
      activeEvent.requireFacebook && {
        key: "facebook" as const,
        label: "Suivre sur Facebook",
        href: FACEBOOK_URL,
        done: eventPrereqs.facebook,
      },
      activeEvent.requireInstagram && {
        key: "instagram" as const,
        label: "Suivre sur Instagram",
        href: INSTAGRAM_URL,
        done: eventPrereqs.instagram,
      },
      activeEvent.requireTiktok && {
        key: "tiktok" as const,
        label: "Suivre sur TikTok",
        href: TIKTOK_URL,
        done: eventPrereqs.tiktok,
      },
      activeEvent.requireReview && {
        key: "review" as const,
        label: "Laisser un avis Google",
        href: GOOGLE_REVIEWS_URL,
        done: activeEvent.reviewDone || eventPrereqs.review,
      },
      activeEvent.conditionsText && {
        key: "condition" as const,
        label: activeEvent.conditionsText,
        href: activeEvent.conditionsLink || "",
        done: eventPrereqs.condition,
      },
    ].filter(Boolean) as Array<{
      key: "facebook" | "instagram" | "tiktok" | "review" | "condition";
      label: string;
      href: string;
      done: boolean;
    }>;

    const ticketCount = ticketActions.filter((action) => action.done).length;

    return (
      <div
        className="fixed inset-0 z-[55] flex items-end justify-center bg-black/80 px-3 pb-3 pt-8 backdrop-blur-md md:items-center bb-backdrop-in"
        onClick={() => setEventModalOpen(false)}
      >
        <div
          className="bb-surface-strong bb-modal-panel max-h-[calc(100vh-1rem)] w-full max-w-2xl overflow-y-auto p-6 overscroll-contain md:p-7"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="bb-eyebrow flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                Événement
              </p>
              <h3 className="bb-display mt-2 text-2xl font-semibold text-white">
                {activeEvent.title}
              </h3>
            </div>
            <button
              className="bb-button-ghost h-11 w-11 rounded-full px-0"
              onClick={() => setEventModalOpen(false)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {activeEvent.prizeKind === "text" && activeEvent.prizeText && (
            <div className="mt-3">
              <span className="bb-pill border-accent/30 bg-accent/10 text-accentSoft">
                À gagner : {activeEvent.prizeText}
              </span>
            </div>
          )}
          {activeEvent.description && (
            <p className="bb-subtitle mt-3">{activeEvent.description}</p>
          )}

          <p className="mt-5 text-sm leading-6 text-white/65">
            Gagne des tickets : chaque action te donne <strong className="text-accentSoft">+1 ticket</strong>.
            Tu participes automatiquement des ta première action — continue ensuite pour gagner plus de tickets !
          </p>

          {activeEvent.participated && (
            <div className="mt-3 flex items-center gap-3 rounded-[18px] border border-emerald-300/25 bg-emerald-300/10 px-4 py-3">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-200" />
              <p className="text-sm leading-6 text-white/80">
                <span className="font-semibold text-white">Participation confirmée !</span> Bonne chance —
                le tirage aura lieu à la fin de l'événement. Tu peux continuer à gagner des tickets ci-dessous.
              </p>
            </div>
          )}

          <div className="mt-3 grid gap-2">
            {ticketActions.map((action) => (
              <button
                className={cn(
                  "flex items-center justify-between gap-3 rounded-[18px] border px-4 py-3 text-left transition duration-200",
                  action.done
                    ? "border-emerald-300/30 bg-emerald-300/[0.07]"
                    : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]",
                )}
                disabled={action.done || participateBusy}
                key={action.key}
                onClick={() => {
                  if (action.done) return;
                  if (action.href) {
                    window.open(action.href, "_blank", "noopener,noreferrer");
                  }
                  setEventPrereqs((prev) => ({ ...prev, [action.key]: true }));
                  // Cette action ajoute 1 ticket: on synchronise le total avec le
                  // serveur (la 1re fois cree la participation + la box).
                  void participateEvent(ticketCount + 1);
                }}
                type="button"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="text-lg">🎟️</span>
                  <span className="truncate text-sm font-semibold text-white">{action.label}</span>
                </span>
                <span
                  className={cn(
                    "shrink-0 text-xs font-bold uppercase tracking-[0.12em]",
                    action.done ? "text-emerald-200" : "text-accent",
                  )}
                >
                  {action.done ? "+1 ✓" : "+1 🎟️"}
                </span>
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between rounded-[18px] border border-accent/25 bg-accent/[0.06] px-4 py-3">
            <span className="text-sm text-white/70">Tes tickets</span>
            <span className="text-lg font-bold text-accentSoft">🎟️ {ticketCount}</span>
          </div>
        </div>
      </div>
    );
  }




  async function cancel(date: string, slot: AppointmentSlot) {
    // Abonnés, fondateurs et pros : annulation possible a tout moment (tant que le RDV
    // n'est pas marque effectue). Clients standard : jusqu'a 24h avant.
    const flexibleCancel = !!client?.isFounder || client?.clientType === "pro";
    if (!flexibleCancel && !canChangeDay(date)) {
      showToast("Annulation possible jusqu'a 24h avant le rendez-vous.");
      return;
    }

    setBusyAction(true);

    try {
      const response = await fetch(`/api/client/${encodeURIComponent(slug)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, slot }),
      });

      const json = await response.json();
      if (!response.ok || !json.ok) {
        showToast(json.error === "too_late_to_cancel"
          ? "Il est trop tard pour annuler en ligne. Contactez l'atelier."
          : "Impossible d'annuler ce rendez-vous.");
        return;
      }

      showToast("Rendez-vous annulé.");
      setReloadToken((value) => value + 1);
    } catch (saveError) {
      showToast("Erreur réseau pendant l'annulation.");
    } finally {
      setBusyAction(false);
    }
  }

  async function uploadSelectedAppointmentPhotos() {
    if (!selectedAppointment) return;
    if (bookingImageDrafts.length === 0) {
      showToast("Ajoutez au moins une photo.");
      return;
    }

    setBusyAction(true);
    try {
      const formData = new FormData();
      bookingImageDrafts.forEach((draft) => {
        formData.append("images", draft.file);
      });

      const response = await fetch(
        `/api/client/${encodeURIComponent(slug)}/appointments/${selectedAppointment.id}/photos`,
        { method: "POST", body: formData },
      );
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) {
        showToast("Impossible d'envoyer les photos.");
        return;
      }

      clearBookingImages();
      setSelectedAppointment(json.appointment ?? selectedAppointment);
      setReloadToken((value) => value + 1);
      showToast("Photos envoyées à l'admin.");
    } catch (error) {
      showToast("Erreur réseau pendant l'envoi des photos.");
    } finally {
      setBusyAction(false);
    }
  }


  async function saveReview() {
    if (!selectedAppointment) return;
    if (reviewRating < 1 || reviewRating > 5) {
      showToast("Choisissez une note entre 1 et 5.");
      return;
    }

    setSavingReview(true);

    try {
      const response = await fetch(
        `/api/client/${encodeURIComponent(slug)}/appointments/${selectedAppointment.id}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rating: reviewRating,
            review: reviewText.trim(),
          }),
        },
      );

      const json = (await response.json()) as SaveReviewResponse;
      if (!response.ok || !json.ok || !json.appointment) {
        showToast("Impossible d'enregistrer votre avis.");
        return;
      }

      setAppointments((current) =>
        current.map((appointment) =>
          appointment.id === json.appointment?.id ? json.appointment : appointment,
        ),
      );
      setSelectedAppointment((current) =>
        current && current.id === json.appointment?.id ? json.appointment : current,
      );
      showToast("Merci, votre avis a bien été enregistré.");
    } catch (saveError) {
      showToast("Erreur réseau pendant l'enregistrement.");
    } finally {
      setSavingReview(false);
    }
  }


  const canReviewSelected =
    !!selectedAppointment &&
    selectedAppointment.status === "done" &&
    appointments.some((appointment) => appointment.id === selectedAppointment.id);

  // N'affiche le plein-ecran de chargement qu'au tout premier chargement
  // (quand aucune donnee n'est encore disponible). Les rechargements en
  // arriere-plan (changement de mois, refresh) gardent la page affichee
  // pour eviter le flash de chargement entre les pages.
  if (loading && !client) {
    return (
      <div className="bb-shell">
        <div className="bb-content flex min-h-[70vh] items-center justify-center">
          <div className="bb-surface flex items-center gap-3 px-6 py-4 text-sm text-white/70">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            Chargement de votre espace client...
          </div>
        </div>
      </div>
    );
  }

  if (needsLogin) {
    return <PortalLogin />;
  }

  if (error || !client || !month) {
    return (
      <div className="bb-shell">
        <div className="bb-content max-w-3xl">
          <div className="bb-surface-strong p-8 text-center">
            <p className="bb-eyebrow">Carte introuvable</p>
            <h1 className="bb-display mt-4 text-3xl font-semibold text-white">
              Impossible d&apos;ouvrir cet espace.
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/65">
              Vérifiez le lien NFC ou rouvrez votre carte depuis le lien fourni par Bryan Cars.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const clientData = client;

  const quickCards = [
    {
      view: "booking" as const,
      title: "Prendre rendez-vous",
      copy: freeSlot
        ? `${formatDateFR(freeSlot.date, { day: "numeric", month: "short" })} · ${slotLabel(
            freeSlot.slot,
          )}`
        : "Planning a consulter",
      icon: CalendarClock,
    },
    {
      view: "vehicles" as const,
      title: "Mes véhicules",
      copy:
        vehicles.length <= 1
          ? vehicleTitle(activeVehicle ?? { model: clientData.vehicleModel })
          : `${vehicles.length} véhicules enregistrés`,
      icon: CarFront,
    },
    {
      view: "shop" as const,
      title: "Mes avantages",
      copy: `${clientData.bcPoints} BC'Coin${clientData.bcPoints > 1 ? "s" : ""} disponibles`,
      icon: Gift,
    },
    {
      view: "history" as const,
      title: "Historique et suivi",
      copy: upcomingAppointment
        ? `Prochain passage: ${formatDateFR(upcomingAppointment.date, {
            day: "numeric",
            month: "short",
          })}`
        : "Photos, avis et dossiers",
      icon: Clock3,
    },
  ];

  const homeQuickCards = quickCards.filter(
    (card) => !(clientData.clientType === "pro" && card.view === "vehicles"),
  );

  // Les pros n'ont ni abonnement ni BC'Coins : leur onglet « Avantages » porte les forfaits partenaire.
  const navItems: NavItem[] = PORTAL_NAV_ITEMS.filter(
    (item) => clientData.clientType !== "pro" || item.view !== "subscription",
  ).map((item) =>
    clientData.clientType === "pro" && item.view === "shop"
      ? { ...item, label: "Forfaits", icon: Sparkles }
      : item,
  );

  function renderHeader() {
    return (
      <header className="portal-bar">
        <Link aria-label="Bryan Cars, accueil" className="portal-brand" to={portalHref("home")}>
          <img alt="" height={38} src="/brand/bc-mark.webp" width={38} />
          <span>Bryan Cars</span>
        </Link>
        <nav aria-label="Espace client" className="portal-nav">
          {navItems.map((item) => (
            <Link aria-current={requestedView === item.view ? "page" : undefined} key={item.view} to={portalHref(item.view)}>
              {item.label}
            </Link>
          ))}
        </nav>
        {clientPushSupported() && !pushEffectivelyActive && (
          <button aria-label="Activer les notifications" className="icon-btn" disabled={pushBusy} onClick={() => { void handleEnablePush(); }} type="button">
            <Bell />
          </button>
        )}
        <button aria-label="Contacter Bryan Cars" className="icon-btn" onClick={() => setContactModalOpen(true)} type="button">
          <Phone />
        </button>
        <InstallAppButton
          appName="Bryan Cars"
          className="btn btn-line btn-small"
          startUrl={`/card/${encodeURIComponent(slug)}`}
        />
      </header>
    );
  }

  function renderAppointmentCard(appointment: ClientAppointment) {
    return (
      <button
        className="bc-panel bc-panel-accent bb-hover-lift w-full p-4 text-left md:p-5"
        key={appointment.id}
        onClick={() => {
          void openAppointmentModal(appointment);
        }}
        type="button"
      >
        <div className="flex items-start gap-4">
          <span className="bb-date-block">
            <span className="bb-display text-[22px] font-extrabold leading-none text-white">
              {dateBlockParts(appointment.date).day}
            </span>
            <span className="mt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-accent">
              {dateBlockParts(appointment.date).month}
            </span>
          </span>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className={cn("bb-pill", appointmentStatusClasses(appointment.status))}>
                {appointmentStatusLabel(appointment.status)}
              </div>
              {appointment.includedPlanName && (
                <div className="bb-pill border-accent/35 bg-accent/10 text-accentSoft">Compris dans {appointment.includedPlanName}</div>
              )}
              <div className="bb-pill border-white/12 bg-white/[0.04] text-white/65">
                {slotLabel(appointment.slot)}
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-white md:text-lg">
                {formatDateFR(appointment.date)}
              </h3>
              <p className="mt-1 text-sm text-white/60">
                {slotWindowLabel(appointment.slot)} · {formatTimeHHMM(appointment.time)} ·{" "}
                {appointment.vehicleModel || clientData.vehicleModel || "Véhicule"}
              </p>
            </div>

            <p className="max-w-2xl text-sm leading-6 text-white/58">
              {previewNote(appointment.adminNote)}
            </p>

            {appointment.goodies && appointment.goodies.length > 0 && (
              <div className="flex items-center gap-2 rounded-2xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm font-semibold text-accentSoft">
                <Gift className="h-4 w-4 shrink-0" />
                <span>Cadeau à récupérer : {appointment.goodies.join(", ")}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {(appointment.status === "done" || appointment.userRating) && (
                <>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold",
                      appointment.hasPhotos
                        ? "border-accent/35 bg-accent/10 text-accentSoft"
                        : "border-white/10 bg-white/[0.03] text-white/45",
                    )}
                  >
                    <Camera className="h-3 w-3" />
                    {appointment.hasPhotos ? "Photos disponibles" : "Pas de photos"}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold",
                      appointment.userRating
                        ? "border-accent/35 bg-accent/10 text-accentSoft"
                        : "border-white/10 bg-white/[0.03] text-white/45",
                    )}
                  >
                    <Star className="h-3 w-3" />
                    {appointment.userRating ? `Votre avis : ${appointment.userRating}/5` : "Avis a laisser"}
                  </span>
                </>
              )}
            </div>
          </div>

          <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-white/35" />
        </div>
      </button>
    );
  }

  function appointmentCalendarEvent(appt: ClientAppointment): CalendarEvent {
    return {
      title: "Bryan Cars - Detailing",
      date: appt.date,
      time: appt.time,
      slot: appt.slot,
      location: "Atelier Bryan Cars, Louhans",
      details: `Detailing ${appt.vehicleModel || clientData.vehicleModel || ""}`.trim(),
    };
  }


  async function openRecap() {
    setRecapOpen(true);
    if (recapData) return;
    setRecapLoading(true);
    try {
      const response = await fetch(`/api/client/${encodeURIComponent(slug)}/recap`);
      const json = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        recap?: {
          year: number;
          visits: number;
          amountPaidCents: number;
          bcEarned: number;
          vehicles: number;
          reviews: number;
          photos: number;
        };
      };
      if (json.ok && json.recap) setRecapData(json.recap);
    } catch {
      /* best-effort */
    } finally {
      setRecapLoading(false);
    }
  }




  // Assistant guide (scripte): menus + boutons qui declenchent les actions.
  function renderAssistant() {
    const act = (fn: () => void) => {
      setAssistantOpen(false);
      setAssistantScreen("root");
      fn();
    };
    const goTo = (screen: string) => setAssistantScreen(screen);

    const upcoming = appointments
      .filter((a) => a.status === "requested" || a.status === "confirmed")
      .slice(0, 6);
    const tarifs = appointments.filter(
      (a) => a.priceStatus === "waiting_client_approval" || a.priceStatus === "waiting_payment",
    );
    const quoteFirst = clientData.clientType !== "pro";

    // --- FAQ de l'assistant ---
    // Pour AJOUTER/MODIFIER une reponse : edite ce tableau. Mise en forme :
    // les sauts de ligne sont conserves (whitespace-pre-line), et une ligne qui
    // commence par "• " s'affiche comme une puce. (Voir aussi CLAUDE.md.)
    const faqList: Array<{ q: string; a: string }> = [
      {
        q: "Comment est calculé mon tarif ?",
        a:
          "Avec un abonnement, un soin est compris à chaque échéance : il n'y a rien à payer le jour du rendez-vous.\n\n" +
          "Pour tout le reste, tu décris la voiture avec des photos et Bryan Cars t'envoie un devis en euros. " +
          "Tu le règles, puis tu choisis ton créneau.",
      },
      {
        q: "Comment annuler ou déplacer un RDV ?",
        a:
          "Va dans Compte puis Mes rendez-vous, ouvre la fiche et choisis « Annuler le RDV ».\n" +
          "• Abonnés et pros : à tout moment, tant que le rendez-vous n'a pas eu lieu. Le soin compris redevient disponible.\n" +
          "• Autres comptes : jusqu'à 24 h avant.\n\n" +
          "Si le rendez-vous était payé par devis, contacte Bryan Cars pour le remboursement.",
      },
      {
        q: "Comment se passe un rendez-vous ?",
        a: quoteFirst
          ? "1. Tu choisis ton véhicule et les prestations souhaitées.\n" +
            "2. Tu ajoutes des photos puis envoies gratuitement ta demande de devis.\n" +
            "3. Bryan Cars fixe le prix exact : tu peux payer ou refuser la proposition.\n" +
            "4. Après le paiement, tu choisis ton jour, ta demi-journée et ton heure.\n\n" +
            "Avec un abonnement, tu passes directement au choix du jour."
          : "1. Tu choisis un jour, une demi-journée et ton heure.\n" +
            "2. Tu indiques librement le véhicule concerné.\n" +
            "3. Le rendez-vous professionnel est automatiquement confirmé.",
      },
      {
        q: "Comment payer ?",
        a:
          "Un devis se règle par carte sur la page sécurisée de SumUp. Un abonnement est débité " +
          "automatiquement sur la carte enregistrée, au début de chaque période.\n\n" +
          "Chaque paiement a sa facture dans Compte, puis Mes factures.",
      },
      {
        q: "Comment fonctionne l'abonnement ?",
        a:
          "Tu choisis une formule pour une voiture, avec un engagement de 12 mois. À chaque période payée, un soin est compris.\n" +
          "• Un soin non utilisé est gardé pour la période suivante, puis il est perdu.\n" +
          "• Un deuxième lavage dans la même période passe par un devis.\n" +
          "• Tu changes de carte ou tu résilies depuis l'onglet Abonnement.",
      },
      {
        q: "Comment marchent les BC'Coins ?",
        a:
          "Les BC'Coins récompensent ta fidélité :\n" +
          "• Ils sont ajoutés après tes prestations payées et effectuées\n" +
          "• Ils comptent double pour les abonnés\n" +
          "• Échange en boutique fidélité (ex. 2000 BC = bon de 100 €)\n" +
          "• 1 BC vaut environ 0,05 €",
      },
    ];

    let botText = "";
    let chips: Array<{ label: string; onClick: () => void; brand?: boolean }> = [];

    if (assistantScreen === "rdv") {
      if (upcoming.length === 0) {
        botText = "Tu n'as pas de rendez-vous à venir.";
        chips = [
          { label: quoteFirst ? "➕ Faire un devis" : "➕ Prendre un RDV", onClick: () => act(() => navigateView("booking")), brand: true },
          { label: "← Menu", onClick: () => goTo("root") },
        ];
      } else {
        botText = "Voici tes rendez-vous à venir. Lequel veux-tu ouvrir ?";
        chips = upcoming.map((a) => ({
          label: `${formatDateFR(a.date)} · ${slotLabel(a.slot)}`,
          onClick: () => act(() => void openAppointmentModal(a)),
        }));
        chips.push({ label: "← Menu", onClick: () => goTo("root") });
      }
    } else if (assistantScreen === "tarif") {
      if (tarifs.length === 0) {
        botText = "Aucun tarif à valider pour le moment 🎉";
        chips = [{ label: "← Menu", onClick: () => goTo("root") }];
      } else {
        botText = "Ces rendez-vous attendent ta validation de tarif :";
        chips = tarifs.map((a) => ({
          label: `${formatDateFR(a.date)} — valider`,
          onClick: () => act(() => void openAppointmentModal(a)),
          brand: true,
        }));
        chips.push({ label: "← Menu", onClick: () => goTo("root") });
      }
    } else if (assistantScreen === "box") {
      if (clientData.isFounder) {
        botText = "Tes BC'Coins s'échangent dans l'onglet Avantages.";
        chips = [
          { label: "Voir les récompenses", onClick: () => act(() => navigateView("shop")), brand: true },
          { label: "← Menu", onClick: () => goTo("root") },
        ];
      } else {
        botText = clientData.reviewBoxOpenedAt
          ? "Tu as déjà ouvert ta box avis. Merci !"
          : "Laisse un avis Google et ouvre ta box surprise (1 par compte) !";
        chips = [
          ...(clientData.reviewBoxOpenedAt
            ? []
            : [
                {
                  label: "Ouvrir ma box",
                  onClick: () => act(() => void openReviewBoxFlow()),
                  brand: true,
                },
              ]),
          { label: "← Menu", onClick: () => goTo("root") },
        ];
      }
    } else if (assistantScreen === "faq") {
      botText = "Choisis une question :";
      chips = faqList.map((f, i) => ({ label: f.q, onClick: () => goTo(`faq:${i}`) }));
      chips.push({ label: "← Menu", onClick: () => goTo("root") });
    } else if (assistantScreen.startsWith("faq:")) {
      const item = faqList[Number(assistantScreen.split(":")[1])];
      botText = item ? item.a : "Question introuvable.";
      chips = [
        { label: "← Autres questions", onClick: () => goTo("faq") },
        { label: "Menu", onClick: () => goTo("root") },
      ];
    } else if (assistantScreen === "contact") {
      botText = "Comment veux-tu nous joindre ?";
      chips = [
        {
          label: "WhatsApp",
          onClick: () => act(() => window.open(WHATSAPP_URL, "_blank", "noopener,noreferrer")),
          brand: true,
        },
        { label: "Appeler", onClick: () => act(() => { window.location.href = PHONE_URL; }) },
        { label: "← Menu", onClick: () => goTo("root") },
      ];
    } else {
      botText = `Salut ${clientData.firstName || ""} 👋 Je peux t'aider a quoi ?`;
      chips = [
        { label: "📅 Mes rendez-vous", onClick: () => goTo("rdv") },
        { label: quoteFirst ? "💶 Consulter mon devis" : "💶 Valider un tarif", onClick: () => quoteFirst ? act(() => navigateView("booking")) : goTo("tarif") },
        { label: quoteFirst ? "➕ Faire un devis" : "➕ Prendre un RDV", onClick: () => act(() => navigateView("booking")) },
        { label: "🎁 Box & récompenses", onClick: () => goTo("box") },
        { label: "❓ Questions fréquentes", onClick: () => goTo("faq") },
        { label: "📞 Contacter", onClick: () => goTo("contact") },
      ];
    }

    return (
      <>
        {!assistantOpen && (
          <button
            aria-label="Assistant"
            data-docked={requestedView === "booking" && !chatPos ? "true" : undefined}
            onClick={(event) => { if (event.detail === 0) setAssistantOpen(true); }}
            className="bb-button-brand fixed bottom-20 right-4 z-[35] grid h-14 w-14 touch-none place-items-center rounded-full p-0 shadow-[0_12px_30px_rgba(0,0,0,0.45)] md:bottom-6"
            onPointerDown={(event) => {
              chatDragRef.current = { startX: event.clientX, startY: event.clientY, moved: false };
              try {
                (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
              } catch {
                /* noop */
              }
            }}
            onPointerMove={(event) => {
              const drag = chatDragRef.current;
              if (!drag) return;
              const dx = event.clientX - drag.startX;
              const dy = event.clientY - drag.startY;
              if (!drag.moved && Math.hypot(dx, dy) < 6) return;
              drag.moved = true;
              const size = 56;
              const x = Math.min(Math.max(8, event.clientX - size / 2), window.innerWidth - size - 8);
              const y = Math.min(Math.max(8, event.clientY - size / 2), window.innerHeight - size - 8);
              setChatPos({ x, y });
            }}
            onPointerUp={(event) => {
              const drag = chatDragRef.current;
              chatDragRef.current = null;
              try {
                (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
              } catch {
                /* noop */
              }
              if (drag && !drag.moved) setAssistantOpen(true);
            }}
            style={chatPos ? { left: chatPos.x, top: chatPos.y, right: "auto", bottom: "auto" } : undefined}
            type="button"
          >
            <MessageCircle className="h-6 w-6" />
          </button>
        )}
        {assistantOpen && (
          <div
            className="bb-modal-panel fixed bottom-20 right-4 z-[35] flex w-[min(92vw,360px)] flex-col overflow-hidden rounded-[18px] border border-[color:var(--bb-border-strong)] shadow-[0_24px_70px_rgba(0,0,0,0.6)] md:bottom-6"
            style={{ background: "var(--bb-glass-solid-2)" }}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-[14px] bg-[linear-gradient(135deg,rgb(var(--bb-accent2-rgb)/1),var(--bb-accent))] text-[color:var(--bb-button-ink)]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-white">Assistant Bryan Cars</p>
                  <p className="text-[11px] text-white/45">Réponse immédiate</p>
                </div>
              </div>
              <button
                className="bb-button-ghost h-8 w-8 rounded-full px-0"
                onClick={() => setAssistantOpen(false)}
                type="button"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-4">
              <div className="whitespace-pre-line rounded-[18px] rounded-tl-[4px] border border-[color:var(--bb-border)] bg-accent/[0.09] p-3.5 text-sm leading-6 text-white/85">
                {botText}
              </div>
              <div className="mt-3 flex flex-col gap-2">
                {chips.map((chip, index) => (
                  <button
                    className={cn(
                      "min-h-[44px] rounded-full px-4 py-2 text-left text-sm font-semibold transition active:scale-[0.98]",
                      chip.brand
                        ? "bb-button-brand justify-start"
                        : "border border-[color:var(--bb-border-strong)] bg-accent/[0.06] text-white hover:bg-accent/[0.14]",
                    )}
                    key={index}
                    onClick={chip.onClick}
                    type="button"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  function renderRecapTeaser() {
    const year = new Date().getFullYear();
    return (
      <button
        className="bb-rise bb-gold-frame bb-hover-lift group flex w-full items-center justify-between gap-4 overflow-hidden rounded-[18px] bg-[color:var(--bb-glass-solid)] p-5 text-left"
        onClick={() => {
          void openRecap();
        }}
        type="button"
      >
        <div className="min-w-0">
          <p className="bb-eyebrow flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Mon année {year}
          </p>
          <p className="mt-1 text-lg font-bold text-white">Découvre ton année Bryan Cars</p>
          <p className="mt-0.5 text-sm text-white/60">Prestations, paiements et BC&apos;Coins...</p>
        </div>
        <ArrowRight className="h-5 w-5 shrink-0 text-accent transition group-hover:translate-x-1" />
      </button>
    );
  }

  function dismissNotifBanner() {
    if (slug) {
      try {
        window.sessionStorage.setItem(`bb-notif-banner:${slug}`, "1");
      } catch {
        /* sessionStorage indisponible */
      }
    }
    setNotifBannerDismissed(true);
  }

  // Bandeau d'accueil: inciter a activer les notifications (sinon les clients
  // ratent les notifs de rendez-vous / validation de tarif).
  // Cas Apple: sur iPhone/iPad, le push web n'existe QUE si l'app est installee
  // sur l'ecran d'accueil -> on invite d'abord a installer.
  function renderNotifBanner() {
    if (notifBannerDismissed) return null;
    if (pushEffectivelyActive) return null;

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true;
    const ua = nav.userAgent || "";
    const isIOS =
      /iphone|ipad|ipod/i.test(ua) ||
      (nav.platform === "MacIntel" && (nav.maxTouchPoints || 0) > 1);
    const pushSupported = clientPushSupported();

    // iPhone/iPad hors application installee: push indisponible -> installer d'abord.
    if (!pushSupported && isIOS && !isStandalone) {
      return (
        <div className="bb-rise flex items-start justify-between gap-3 rounded-[18px] border border-accent/30 bg-accent/[0.08] p-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-accent/40 bg-accent/15 text-accentSoft">
              <Bell className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">Activez les notifications (iPhone)</p>
              <p className="text-sm leading-6 text-white/65">
                Sur iPhone, installe d&apos;abord l&apos;app : <span className="font-semibold text-white">Partager → Plus →</span>
                <span className="font-semibold text-white"> « Sur l&apos;écran d&apos;accueil »</span>. Rouvre ensuite l&apos;app pour activer les notifs.
              </p>
            </div>
          </div>
          <button
            className="bb-button-ghost h-9 w-9 shrink-0 rounded-full px-0"
            onClick={dismissNotifBanner}
            type="button"
            aria-label="Masquer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      );
    }

    if (!pushSupported) return null;

    return (
      <div className="bb-rise flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-accent/30 bg-accent/[0.08] p-4">
        <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-accent/40 bg-accent/15 text-accentSoft">
            <Bell className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Activez les notifications</p>
            <p className="text-sm leading-6 text-white/65">
              {clientData.clientType === "pro"
                ? "Soyez prévenu immédiatement pour vos rendez-vous professionnels."
                : "Soyez prévenu pour vos rendez-vous, la validation des tarifs et vos récompenses."}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            className="bb-button-brand px-4 py-2"
            disabled={pushBusy}
            onClick={() => {
              void handleEnablePush();
            }}
            type="button"
          >
            {pushBusy ? "..." : "Activer"}
          </button>
          <button
            className="bb-button-ghost h-9 w-9 rounded-full px-0"
            onClick={dismissNotifBanner}
            type="button"
            aria-label="Masquer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // Bandeau d'accueil: photos demandees par l'admin (ouvre directement la fiche).
  function renderPhotosRequestBanner() {
    const appt = photosPendingAppointment;
    if (!appt) return null;
    return (
      <button
        className="bb-rise group flex w-full items-center justify-between gap-4 rounded-[18px] border border-amber-300/40 bg-amber-300/[0.10] p-4 text-left transition duration-200 hover:bg-amber-300/[0.16] md:p-5"
        onClick={() => {
          void openAppointmentModal(appt);
        }}
        type="button"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-amber-300/40 bg-amber-300/15 text-amber-200">
            <Camera className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.16em] text-amber-200/80">Action requise</p>
            <p className="mt-1 text-base font-semibold text-white">
              Photos demandées — RDV du{" "}
              {formatDateFR(appt.date, { day: "numeric", month: "long" })}
            </p>
            <p className="mt-0.5 text-sm text-white/65 line-clamp-2">
              {appt.photosRequestMessage || "Ajoute quelques photos du véhicule pour valider le tarif."}
            </p>
          </div>
        </div>
        <ArrowRight className="h-5 w-5 shrink-0 text-amber-200 transition group-hover:translate-x-1" />
      </button>
    );
  }

  // Bandeau d'accueil: tarif a valider sur un RDV (ouvre directement la fiche).
  function renderPriceValidationBanner() {
    const appt = pricePendingAppointment;
    if (!appt) return null;
    const euroPrice = appt.approvedPriceCents;
    return (
      <button
        className="bb-rise group flex w-full items-center justify-between gap-4 rounded-[18px] border border-amber-300/40 bg-amber-300/[0.10] p-4 text-left transition duration-200 hover:bg-amber-300/[0.16] md:p-5"
        onClick={() => {
          void openAppointmentModal(appt);
        }}
        type="button"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-amber-300/40 bg-amber-300/15 text-amber-200">
            <CreditCard className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.16em] text-amber-200/80">Action requise</p>
            <p className="mt-1 text-base font-semibold text-white">
              {euroPrice != null ? "Finaliser et payer" : "Tarif en cours de préparation"} — RDV du{" "}
              {formatDateFR(appt.date, { day: "numeric", month: "long" })}
            </p>
            <p className="mt-0.5 text-sm text-white/65">
              {euroPrice != null
                ? `Montant validé : ${formatMoneyCents(euroPrice)}. Le paiement confirme le rendez-vous.`
                : "Bryan Cars finalise votre devis personnalisé en euros."}
            </p>
          </div>
        </div>
        <ArrowRight className="h-5 w-5 shrink-0 text-amber-200 transition group-hover:translate-x-1" />
      </button>
    );
  }

  // Carte membre — identite du compte (wordmark, palier, solde) sur l'accueil.
  // Meme composant pour les 3 univers, seuls le palier et la ligne solde changent.

  // Carte "prochain rendez-vous" : pastille date + statut, ouvre la fiche RDV.
  function renderNextAppointmentCard() {
    const appt = upcomingAppointment;
    if (!appt) {
      const quoteFirst = clientData.clientType !== "pro";
      return (
        <button
          className="bc-panel bc-panel-accent bb-hover-lift bb-rise flex w-full items-center gap-4 p-4 text-left"
          onClick={() => navigateView("booking")}
          type="button"
        >
          <span className="bb-date-block">
            <CalendarClock className="h-5 w-5 text-accent" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-white">Aucun rendez-vous prévu</span>
            <span className="mt-0.5 block text-xs text-white/55">
              {quoteFirst
                ? "Commencez par demander votre devis personnalisé"
                : freeSlot
                ? `Libre dès le ${formatDateFR(freeSlot.date, { day: "numeric", month: "long" })}`
                : "Choisis ton prochain passage"}
            </span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-white/40" />
        </button>
      );
    }
    return (
      <button
        className="bc-panel bc-panel-accent bb-hover-lift bb-rise flex w-full items-center gap-4 p-4 text-left"
        onClick={() => {
          void openAppointmentModal(appt);
        }}
        type="button"
      >
        <span className="bb-date-block">
          <span className="bb-display text-[22px] font-extrabold leading-none text-white">
            {dateBlockParts(appt.date).day}
          </span>
          <span className="mt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-accent">
            {dateBlockParts(appt.date).month}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-white">Prochain rendez-vous</span>
          <span className="mt-0.5 block truncate text-xs text-white/55">
            {slotLabel(appt.slot)} · {formatTimeHHMM(appt.time)} ·{" "}
            {appt.vehicleModel || clientData.vehicleModel || "Véhicule"}
          </span>
          <span className={cn("bb-pill mt-2", appointmentStatusClasses(appt.status))}>
            {appointmentStatusLabel(appt.status)}
          </span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0 text-white/40" />
      </button>
    );
  }

  function renderProHomeView() {
    return (
      <section className="space-y-4">
        {renderNotifBanner()}
        {renderEventTeaser()}

        {/* Accueil PRO — Blueprint : salutation compacte + carte membre */}
        <div className="bb-rise relative">
          <div className="bb-grid-motif pointer-events-none absolute inset-x-[-1rem] top-[-1.5rem] h-40" />
          <div className="relative flex flex-wrap items-center gap-2">
            <div className="bb-pill border-accent/30 bg-accent/10 text-accentSoft">
              <Sparkles className="h-3.5 w-3.5" />
              Accès pro
            </div>
            {clientData.clientType !== "pro" && activeVehicle && (
              <div className="bb-pill border-white/10 bg-white/[0.04] text-white/65">
                <CarFront className="h-3.5 w-3.5 text-accent" />
                {vehicleTitle(activeVehicle)}
              </div>
            )}
          </div>
          <h1 className="bb-display relative mt-3 text-3xl font-extrabold leading-tight text-white md:text-4xl">
            Bonjour <span className="bb-text-gold">{clientData.firstName || clientData.fullName || "client"}</span>,
          </h1>
          <p className="bb-subtitle relative mt-1.5">
            Vos rendez-vous sont directs et automatiquement validés.
          </p>
        </div>

        {/* Action principale — dominante et guidee */}
        <div className="bb-rise bb-rise-2">
          <button
            className="bb-button-brand bb-cta-pulse w-full justify-center py-4 text-base"
            onClick={() => navigateView("booking")}
            type="button"
          >
            <CalendarClock className="mr-2 h-5 w-5" />
            Prendre rendez-vous
          </button>
          <p className="mt-2 text-center text-xs text-white/45">
            Choisissez un jour et une demi-journee — c&apos;est tout.
          </p>
        </div>

        {renderNextAppointmentCard()}

        {/* Actions rapides — grille 2x2 */}
        <section className="bb-rise bb-rise-2 grid grid-cols-2 gap-3">
          {[
            { view: "shop" as const, title: "Forfaits partenaire", copy: "Générer un lien de paiement", icon: Sparkles },
            ...homeQuickCards.filter((card) => card.view !== "booking"),
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                className="bb-hover-lift group rounded-[22px] border border-white/10 bg-white/[0.03] p-4 text-left transition duration-200 hover:border-accent/40 hover:bg-accent/[0.07] active:scale-[0.98]"
                key={card.view}
                onClick={() => navigateView(card.view)}
                type="button"
              >
                <span className="inline-flex rounded-xl border border-white/10 bg-white/[0.05] p-2.5 text-accent transition duration-200 group-hover:scale-110">
                  <Icon className="h-5 w-5" />
                </span>
                <p className="mt-3 text-sm font-semibold text-white">{card.title}</p>
                <p className="mt-1 text-xs leading-5 text-white/55">{card.copy}</p>
              </button>
            );
          })}
          <button
            className="bb-hover-lift group rounded-[22px] border border-white/10 bg-white/[0.03] p-4 text-left transition duration-200 hover:border-accent/40 hover:bg-accent/[0.07] active:scale-[0.98]"
            onClick={() => setContactModalOpen(true)}
            type="button"
          >
            <span className="inline-flex rounded-xl border border-white/10 bg-white/[0.05] p-2.5 text-accent transition duration-200 group-hover:scale-110">
              <Phone className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-white">Besoin d&apos;aide ?</p>
            <p className="mt-1 text-xs leading-5 text-white/55">Contacter Bryan Cars</p>
          </button>
        </section>

        {/* Vehicule actif */}
        <div className="bb-rise bb-rise-3 bb-surface p-4">
          <p className="text-[11px] uppercase tracking-[0.16em] text-white/40">Véhicule actif</p>
          <p className="mt-1.5 text-lg font-semibold text-white">
            {vehicleTitle(activeVehicle ?? { model: clientData.vehicleModel })}
          </p>
          <p className="mt-1 text-sm text-white/55">
            {activeVehicle ? vehicleSubtitle(activeVehicle) : "Aucun détail du véhicule"}
          </p>
        </div>

        {renderSocialSection()}
      </section>
    );
  }



  async function startAppointmentCheckout() {
    if (!selectedAppointment) return;
    setBusyAction(true);
    try {
      const response = await fetch(
        `/api/client/${encodeURIComponent(slug)}/appointments/${selectedAppointment.id}/checkout`,
        { method: "POST", headers: { "Content-Type": "application/json" } },
      );
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) {
        showToast(
          json?.error === "sumup_not_ready"
            ? "Le paiement SumUp n'est pas disponible pour le moment."
            : json?.error === "quote_expired"
              ? "Ce devis a expiré. Le créneau a été libéré."
            : "Impossible de préparer le paiement.",
        );
        return;
      }
      if (json.alreadyPaid) {
        setReloadToken((value) => value + 1);
        showToast("Ce rendez-vous est déjà payé et confirmé.");
        return;
      }
      if (json.hostedCheckoutUrl) {
        window.location.assign(json.hostedCheckoutUrl);
        return;
      }
      showToast("Lien de paiement indisponible.");
    } catch (_error) {
      showToast("Erreur réseau pendant la préparation du paiement.");
    } finally {
      setBusyAction(false);
    }
  }






  const isPro = clientData.clientType === "pro";
  const paidQuote =
    data?.quoteRequest && data.quoteRequest.paymentStatus === "paid" ? data.quoteRequest : null;
  const quoteVehicle = data?.quoteRequest?.vehicle;
  const quoteState: QuoteState = {
    stage: paidQuote
      ? "paid"
      : data?.quoteRequest?.status === "answered" || data?.quoteRequest?.status === "accepted"
        ? "answered"
        : data?.quoteRequest
          ? "pending"
          : "none",
    amountCents: data?.quoteRequest?.amountDueCents ?? data?.quoteRequest?.estimatedPriceCents ?? null,
    vehicle: quoteVehicle ? [quoteVehicle.model || quoteVehicle.label || "Voiture", quoteVehicle.plate].filter(Boolean).join(", ") : null,
  };
  const bookingRights: BookingRight[] = isPro
    ? [{ kind: "pro", key: "pro", title: "Nouveau rendez-vous" }]
    : [
        ...subscriptions.flatMap((subscription): BookingRight[] => {
          const wash = readyWash(subscription);
          return wash
            ? [{
                kind: "included",
                key: `care-${subscription.id}`,
                title: `Soin ${ofMonth(wash.availableFrom)}`,
                vehicleId: subscription.vehicleId,
                vehicleLabel: subscription.vehicleLabel,
                from: wash.availableFrom,
                until: wash.expiresOn,
              }]
            : [];
        }),
        ...(paidQuote
          ? [{
              kind: "quote" as const,
              key: `quote-${paidQuote.id}`,
              title: "Mon devis payé",
              quoteId: paidQuote.id,
              vehicleLabel: quoteState.vehicle ?? "Voiture du devis",
              paidCents: paidQuote.amountDueCents || paidQuote.estimatedPriceCents || 0,
            }]
          : []),
      ];

  function openAppointmentById(id: number) {
    const appointment = appointments.find((item) => item.id === id);
    if (appointment) void openAppointmentModal(appointment);
  }

  function renderBookingView() {
    const subscribed = subscriptions.some(isLive);
    return (
      <section className="booking">
        <header className="portal-head">
          <h1>Réserver</h1>
          <p className="muted">L&apos;atelier prend une voiture le matin et une l&apos;après-midi, du mardi au samedi.</p>
        </header>
        {bookingRights.length > 0 && month && data && (
          <Booking
            card={slug}
            lastBookableDate={data.lastBookableDate}
            month={month}
            onBooked={() => {
              showToast("Rendez-vous confirmé.");
              setReloadToken((value) => value + 1);
              navigateView("home");
            }}
            onMonth={(iso) => navigate(portalHref("booking", iso), { preventScrollReset: true })}
            onOpenAppointment={openAppointmentById}
            rights={bookingRights}
            waitlist={data.waitlist ?? []}
          />
        )}
        {!isPro && !paidQuote && (
          <div className="pane">
            <h2>
              {quoteState.stage === "answered"
                ? `Votre devis est prêt, ${formatMoneyCents(quoteState.amountCents ?? 0)}`
                : quoteState.stage === "pending"
                  ? "Votre devis est à l'étude"
                  : subscribed
                    ? "Un autre soin passe par un devis"
                    : "Tout commence par un devis"}
            </h2>
            <p className="muted">
              {quoteState.stage === "answered"
                ? "Une fois le devis réglé, vous choisissez votre créneau ici."
                : quoteState.stage === "pending"
                  ? "Vous recevez un e-mail dès que le prix est prêt."
                  : subscribed
                    ? "Deuxième lavage dans la période, phares, sièges très tachés : décrivez votre besoin, l'atelier vous donne un prix."
                    : "Décrivez la voiture et ajoutez des photos. L'atelier vous donne un prix, vous le réglez, puis vous choisissez votre créneau."}
            </p>
            <div className="actions">
              <button className="btn btn-gold" onClick={() => setQuoteModalOpen(true)} type="button">
                {quoteState.stage === "none" ? "Demander un devis" : "Voir mon devis"}
              </button>
              {!subscribed && (
                <button className="btn btn-line" onClick={() => navigateView("subscription")} type="button">
                  Voir les abonnements
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    );
  }

  function renderVehiclesView() {
    function openAddTab() {
      if (vehicleDraft.imageFile && vehicleDraft.imagePreviewUrl) URL.revokeObjectURL(vehicleDraft.imagePreviewUrl);
      setVehicleModalMode("create");
      setVehicleEditingId(null);
      setVehicleDraft({ label: "", model: "", plate: "", imageFile: null, imagePreviewUrl: null });
      setGarageTab("add");
    }

    return (
      <section className="client-garage mx-auto max-w-3xl space-y-5 pb-4">
        <header className="bc-page-hero flex items-center justify-between gap-4">
          <div><p className="bc-kicker"><CarFront className="h-4 w-4" /> Espace véhicules</p><h1 className="bb-display mt-3 text-3xl font-black text-white">Mon <span className="bb-text-gold">garage</span></h1><p className="mt-2 text-sm text-white/50">Vos véhicules, leurs photos et leurs rendez-vous au même endroit.</p></div>
          <span className="bc-icon-tile h-14 w-14 shrink-0"><CarFront className="h-7 w-7" /></span>
        </header>
        <div className="bc-segmented grid-cols-2">
          <button aria-pressed={garageTab === "vehicles"} className={cn("bc-segment", garageTab === "vehicles" && "bc-segment-active")} onClick={() => setGarageTab("vehicles")} type="button">Mes véhicules</button>
          <button aria-pressed={garageTab === "add"} className={cn("bc-segment", garageTab === "add" && "bc-segment-active")} onClick={openAddTab} type="button">Ajouter</button>
        </div>

        {garageTab === "vehicles" && (
          <div className="space-y-3">
            {vehicles.length === 0 ? (
              <div className="bc-step-card text-center">
                <CarFront className="mx-auto h-14 w-14 text-accent" />
                <h2 className="bb-display mt-4 text-xl font-black text-white">Votre garage est vide</h2>
                <p className="mt-2 text-sm leading-6 text-white/50">Ajoutez votre véhicule pour simplifier vos prochains rendez-vous.</p>
                <button className="bb-button-brand mt-5 justify-center" onClick={openAddTab} type="button"><Plus className="mr-2 h-4 w-4" /> Ajouter mon véhicule</button>
              </div>
            ) : (
              <>
                {vehicles.map((vehicle) => (
                  <article className="bc-panel bc-panel-accent overflow-hidden p-4" key={vehicle.id}>
                    <div className="flex items-center gap-4">
                      <div className="grid h-24 w-32 shrink-0 place-items-center overflow-hidden rounded-[20px] border border-white/10 bg-[radial-gradient(circle_at_50%_35%,rgb(var(--bb-accent-rgb)/0.18),transparent_70%)] text-accent">
                        {vehicle.imageUrl ? <img alt={vehicle.model || vehicle.label || "Véhicule"} className="h-full w-full object-cover" src={vehicle.imageUrl} /> : <CarFront className="h-11 w-11" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate text-lg font-black text-white">{vehicle.model || vehicle.label || "Véhicule"}</h2>
                          {vehicle.isPrimary && <span className="bb-pill border-accent/30 bg-accent/10 text-accentSoft">Principal</span>}
                        </div>
                        <p className="mt-2 text-sm font-bold uppercase tracking-[0.12em] text-white/55">{vehicle.plate || "Plaque non renseignée"}</p>
                      </div>
                    </div>
                    <div className="mt-4 flex gap-2">
                      <button className="bb-button-ghost flex-1 justify-center" onClick={() => openVehicleEdit(vehicle)} type="button"><PencilLine className="mr-2 h-4 w-4" /> Modifier</button>
                      <button className="bb-button-ghost flex-1 justify-center" onClick={() => { setQuoteVehicleId(vehicle.id); setQuoteModalOpen(true); }} type="button"><FileText className="mr-2 h-4 w-4" /> Faire un devis</button>
                      <button aria-label={`Retirer ${vehicle.model || vehicle.label || "ce véhicule"}`} className="bb-icon-btn h-11 w-11" disabled={deletingVehicleId === vehicle.id} onClick={() => { void deleteVehicle(vehicle.id); }} type="button"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </article>
                ))}
                <button className="flex min-h-16 w-full items-center justify-center gap-2 rounded-[22px] border border-dashed border-accent/35 text-sm font-bold text-accentSoft" onClick={openAddTab} type="button"><Plus className="h-4 w-4" /> Ajouter un véhicule</button>
              </>
            )}
          </div>
        )}

        {garageTab === "add" && (
          <article className="bc-step-card">
            <h2 className="bb-display text-2xl font-black text-white">Ajouter un véhicule</h2>
            <p className="mt-2 text-sm text-white/50">La photo est optionnelle. Un visuel générique sera utilisé sinon.</p>
            <div className="mt-5 grid h-44 place-items-center overflow-hidden rounded-[18px] border border-dashed border-accent/30 bg-black/20 text-accent">
              {vehicleDraft.imagePreviewUrl ? <img alt="Aperçu" className="h-full w-full object-cover" src={vehicleDraft.imagePreviewUrl} /> : <CarFront className="h-16 w-16" />}
            </div>
            <label className="bb-button-ghost mt-3 w-full cursor-pointer justify-center"><Camera className="mr-2 h-4 w-4" /> Choisir une photo<input accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0] ?? null; if (!file) return; setVehicleDraft((current) => { if (current.imageFile && current.imagePreviewUrl) URL.revokeObjectURL(current.imagePreviewUrl); return { ...current, imageFile: file, imagePreviewUrl: URL.createObjectURL(file) }; }); }} type="file" /></label>
            <div className="mt-5 grid gap-4">
              <label className="space-y-2"><span className="text-xs font-bold uppercase tracking-[0.15em] text-white/45">Nom du véhicule</span><input className="bb-input" onChange={(event) => setVehicleDraft((current) => ({ ...current, label: event.target.value }))} placeholder="Ex. Mon SUV" value={vehicleDraft.label} /></label>
              <label className="space-y-2"><span className="text-xs font-bold uppercase tracking-[0.15em] text-white/45">Modèle</span><input className="bb-input" onChange={(event) => setVehicleDraft((current) => ({ ...current, model: event.target.value }))} placeholder="Ex. Peugeot 3008" value={vehicleDraft.model} /></label>
              <label className="space-y-2"><span className="text-xs font-bold uppercase tracking-[0.15em] text-white/45">Plaque</span><input className="bb-input" onChange={(event) => setVehicleDraft((current) => ({ ...current, plate: event.target.value }))} placeholder="Ex. AB-123-CD" value={vehicleDraft.plate} /></label>
            </div>
            <button className="bb-button-brand mt-6 w-full justify-center py-4" disabled={savingVehicle || (!vehicleDraft.model.trim() && !vehicleDraft.label.trim())} onClick={() => void saveVehicle()} type="button">{savingVehicle ? "Enregistrement..." : "Ajouter au garage"}</button>
          </article>
        )}
      </section>
    );
  }

  async function copyForfaitLink(link: string, key: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      // presse-papiers indisponible: le lien reste affiche pour copie manuelle
    }
  }

  function renderForfaitsView() {
    const forfaits = forfaitData?.forfaits ?? [];
    const orders = forfaitData?.orders ?? [];
    const paymentsReady = forfaitData ? forfaitData.paymentsReady : data?.paymentsReady ?? false;
    const paidCount = orders.filter((order) => order.status === "paid").length;

    return (
      <section className="client-forfaits space-y-4">
        <article className="bb-surface-strong bb-steel-frame relative overflow-hidden p-5 md:p-7">
          <div className="bb-pro-orb bb-pro-orb-steel" />
          <div className="relative z-10 grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <span className="bb-pill border-sky-400/30 bg-sky-400/10 text-sky-200">
                <Sparkles className="h-3.5 w-3.5" />
                Page Préparation vente
              </span>
              <h2 className="bb-display mt-3 text-2xl font-semibold text-white">
                Un seul lien pour tous vos clients
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-white/68">
                Le client choisit son forfait, renseigne son véhicule, ajoute ses photos puis
                paie directement. Scannez le QR code ou partagez le lien ci-dessous.
              </p>
              {forfaitData?.publicLink && (
                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <input className="bb-input min-w-0 flex-1" onFocus={(event) => event.currentTarget.select()} readOnly value={forfaitData.publicLink} />
                  <button className="bb-button-steel justify-center" onClick={() => void copyForfaitLink(forfaitData.publicLink, "public")} type="button">
                    {copiedKey === "public" ? <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-300" /> : <Copy className="mr-2 h-4 w-4" />}
                    {copiedKey === "public" ? "Copié" : "Copier"}
                  </button>
                  <a className="bb-button-ghost justify-center" href={forfaitData.publicLink} rel="noreferrer" target="_blank"><ExternalLink className="mr-2 h-4 w-4" />Ouvrir</a>
                </div>
              )}
              {!paymentsReady && <p className="mt-4 rounded-2xl border border-amber-300/25 bg-amber-300/10 p-3 text-sm text-amber-100">Le paiement SumUp n&apos;est pas encore configuré.</p>}
            </div>
            {forfaitData?.publicLink && <div className="mx-auto rounded-2xl bg-white p-3 shadow-[0_18px_50px_rgba(0,0,0,.35)]"><QrCodeImage className="h-36 w-36" value={forfaitData.publicLink} /></div>}
          </div>
        </article>

        <div className="grid gap-3 md:grid-cols-2">
          {forfaits.map((forfait) => (
            <article className="bb-surface flex flex-col p-5" key={forfait.key}>
              <div className="flex items-start justify-between gap-3"><div><h3 className="text-lg font-semibold text-white">{forfait.label}</h3><p className="mt-1 text-sm text-white/55">{forfait.tagline}</p></div><p className="bb-text-gold shrink-0 text-right text-2xl font-semibold">{forfait.startingAt && <span className="block text-[9px] uppercase tracking-wider text-white/40">À partir de</span>}{formatMoneyCents(forfait.priceCents, forfait.currency)}</p></div>
              <ul className="mt-4 space-y-1.5">{forfait.features.map((feature) => <li className="flex items-start gap-2 text-sm text-white/72" key={feature}><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{feature}</li>)}</ul>
            </article>
          ))}
        </div>

        <article className="bb-surface p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="bb-eyebrow">Suivi des paiements</p>
              <h3 className="bb-display mt-1 text-xl font-semibold text-white">Forfaits réglés</h3>
            </div>
            <span className="bb-pill border-white/12 bg-white/[0.04] text-white/70">
              {paidCount} paye{paidCount > 1 ? "s" : ""} / {orders.length} lien
              {orders.length > 1 ? "s" : ""}
            </span>
          </div>

          {orders.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-white/55">
              Aucun lien généré pour l'instant. Générez un lien ci-dessus pour démarrer le suivi.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {orders.map((order) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                  key={order.id}
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{order.forfaitLabel}</p>
                    <p className="mt-0.5 text-xs text-white/50">
                      {order.status === "paid"
                        ? `${order.customerName || "Client"} a payé le ${formatUnixDateTimeFR(
                            order.paidAt,
                          )}`
                        : order.customerName
                          ? `${order.customerName} · demande du ${formatUnixDateTimeFR(order.createdAt)}`
                          : `Ancien lien généré le ${formatUnixDateTimeFR(order.createdAt)}`}
                    </p>
                    {(order.vehicleModel || order.vehiclePlate) && <p className="mt-1 text-xs text-white/60"><CarFront className="mr-1.5 inline h-3.5 w-3.5 text-accent" />{[order.vehicleModel, order.vehiclePlate].filter(Boolean).join(" · ")}</p>}
                    {order.customerPhone && <a className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-accentSoft hover:underline" href={`tel:${order.customerPhone}`}><Phone className="h-3.5 w-3.5" />{order.customerPhone}</a>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-white">
                      {formatMoneyCents(order.amountCents, order.currency)}
                    </span>
                    <span className={cn("bb-pill", forfaitStatusClasses(order.status))}>
                      {forfaitStatusLabel(order.status)}
                    </span>
                    <button
                      aria-label="Supprimer ce suivi"
                      className="p-1.5 text-white/40 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                      onClick={async () => {
                        if (!window.confirm("Supprimer ce suivi de paiement ?")) return;
                        try {
                          const targetSlug = slug || clientData?.slug || clientData?.cardCode;
                          const res = await fetch(`/api/client/${targetSlug}/forfaits/orders/${order.id}`, {
                            method: "DELETE",
                          });
                          const json = await res.json().catch(() => ({}));
                          if (json.ok) {
                            setReloadToken((t) => t + 1);
                            showToast("Suivi de paiement supprimé.");
                          }
                        } catch {
                          /* best effort */
                        }
                      }}
                      type="button"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    );
  }



  function openProfileInfo() {
    setProfileInfoDraft({
      firstName: clientData.firstName || "",
      lastName: clientData.lastName || "",
      phone: clientData.phone || "",
      addressLine1: clientData.addressLine1 || "",
      postalCode: clientData.postalCode || "",
      city: clientData.city || "",
    });
    setProfileInfoOpen(true);
  }

  async function saveProfileInfo() {
    if (!profileInfoDraft.firstName.trim() || !profileInfoDraft.lastName.trim()) {
      showToast("Indiquez votre prénom et votre nom.");
      return;
    }
    setProfileInfoBusy(true);
    try {
      const response = await fetch(`/api/client/${encodeURIComponent(slug)}/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileInfoDraft),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) {
        showToast("Impossible de mettre à jour vos informations.");
        return;
      }
      setProfileInfoOpen(false);
      setReloadToken((value) => value + 1);
      showToast("Vos informations ont été mises à jour.");
    } catch {
      showToast("Erreur réseau pendant la mise à jour.");
    } finally {
      setProfileInfoBusy(false);
    }
  }

  async function logout() {
    try {
      await Promise.all([postJson("/api/client/session/close"), postJson("/api/subscriptions/access/close")]);
      window.location.assign("/");
    } catch {
      showToast("La déconnexion n'a pas abouti. Réessayez dans un instant.");
    }
  }

  async function shareReferralLink() {
    const referral = data?.referral;
    if (!referral?.shareUrl) return;
    const shareText = `Je t'invite chez Bryan Cars Detailing : tu profites de ${referral.discountPercent} % sur ton premier devis payé.`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Invitation Bryan Cars", text: shareText, url: referral.shareUrl });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${referral.shareUrl}`);
      setCopiedKey("referral");
      window.setTimeout(() => setCopiedKey((current) => (current === "referral" ? null : current)), 1800);
      showToast("Lien d'invitation copié.");
    } catch {
      showToast("Impossible de copier le lien sur cet appareil.");
    }
  }

  function renderAccountView() {
    const displayName =
      clientData.fullName ||
      [clientData.firstName, clientData.lastName].filter(Boolean).join(" ") ||
      "Client Bryan Cars";
    const accountRows = [
      {
        label: "Mes informations",
        icon: UserRound,
        action: openProfileInfo,
      },
      ...(clientData.clientType === "pro"
        ? []
        : [
            { label: "Mes véhicules", icon: CarFront, action: () => navigateView("vehicles") },
            { label: "Mon abonnement", icon: Repeat, action: () => navigateView("subscription") },
          ]),
      { label: "Mes rendez-vous", icon: CalendarClock, action: () => navigateView("history") },
      {
        label: "Mes factures",
        icon: FileText,
        action: () => {
          setHistoryTab("mine");
          setHistoryFilter("all");
          navigateView("history");
        },
      },
      {
        label: "Mes avis",
        icon: Star,
        action: () => {
          setHistoryTab("mine");
          setHistoryFilter("done");
          navigateView("history");
        },
      },
      {
        label: pushEffectivelyActive ? "Notifications activées" : "Activer les notifications",
        icon: Bell,
        action: () => void handleEnablePush(),
      },
      { label: "Se déconnecter de cet appareil", icon: LogOut, action: () => void logout() },
    ];

    return (
      <>
      <section className="client-account mx-auto max-w-3xl space-y-5">
        <div className="bc-page-hero bb-rise flex items-center justify-between">
          <div><p className="bc-kicker"><UserRound className="h-4 w-4" /> Espace personnel</p><h1 className="bb-display mt-3 text-3xl font-black text-white">Mon <span className="bb-text-gold">compte</span></h1><p className="mt-2 text-sm text-white/50">Vos informations et préférences Bryan Cars.</p></div>
          <span className="bc-icon-tile h-14 w-14 shrink-0"><UserRound className="h-7 w-7" /></span>
        </div>

        <article className="bc-panel bc-panel-accent flex items-center gap-4 p-5 md:p-6">
          <div className="grid h-20 w-20 shrink-0 place-items-center rounded-full border border-accent/40 bg-[radial-gradient(circle_at_35%_30%,rgb(var(--bb-accent-rgb)/0.28),rgba(0,0,0,0.45))] text-2xl font-black text-accent shadow-[0_0_28px_rgb(var(--bb-glow-rgb)/0.15)]">
            BC
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-extrabold text-white">{displayName}</h2>
            <p className="mt-1 truncate text-sm text-white/50">{clientData.email || clientData.phone || "Compte client"}</p>
            <div className="bb-pill mt-3 w-fit border-accent/35 bg-accent/10 text-accentSoft">
              {clientData.isFounder ? "Fondateur" : clientData.clientType === "pro" ? "Professionnel" : "Membre"}
            </div>
          </div>
        </article>

        {clientData.clientType !== "pro" && data?.referral && (
          <article className="bc-panel bc-panel-accent overflow-hidden p-5 md:p-6">
            <div className="flex items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-accent/30 bg-accent/12 text-accent">
                <Gift className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="bb-eyebrow">Parrainage</p>
                <h2 className="bb-display mt-2 text-xl font-black text-white">10 % pour vous deux</h2>
                <p className="mt-2 text-sm leading-6 text-white/58">
                  Votre invité profite de 10 % sur son premier devis. Dès que ce devis est payé, vous recevez 10 % sur votre prochain devis.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-black/15 p-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/38">Invitations validées</p>
                <p className="mt-2 text-2xl font-black text-white">{data.referral.qualifiedReferrals}</p>
              </div>
              <div className="rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] p-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-100/60">Remises disponibles</p>
                <p className="mt-2 text-2xl font-black text-emerald-200">{data.referral.availableRewards}</p>
              </div>
            </div>

            {data.referral.availableRewards > 0 && (
              <p className="mt-3 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.06] px-3 py-2.5 text-xs font-semibold leading-5 text-emerald-100">
                Votre prochaine remise sera automatiquement déduite du prochain devis chiffré par Bryan Cars.
              </p>
            )}

            <button className="bb-button-brand mt-5 w-full justify-center py-4" onClick={() => void shareReferralLink()} type="button">
              {copiedKey === "referral" ? <CheckCircle2 className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
              {copiedKey === "referral" ? "Lien copié" : "Inviter quelqu'un"}
            </button>
            <p className="mt-3 text-center text-[10px] uppercase tracking-[0.12em] text-white/32">Code {data.referral.code} · une remise maximum par devis</p>
          </article>
        )}

        <article className="bc-panel overflow-hidden p-2">
          {accountRows.map((row) => {
            const Icon = row.icon;
            return (
              <button
                className="flex w-full items-center gap-3 border-b border-white/8 px-3 py-4 text-left last:border-0 hover:bg-white/[0.03]"
                key={row.label}
                onClick={row.action}
                type="button"
              >
                <span className="bc-icon-tile h-10 w-10 rounded-xl">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="flex-1 text-sm font-bold text-white">{row.label}</span>
                <ArrowRight className="h-5 w-5 text-accent" />
              </button>
            );
          })}
        </article>

        <button className="bb-button-ghost w-full justify-center" onClick={() => setContactModalOpen(true)} type="button">
          Contacter Bryan Cars
        </button>
      </section>
      {profileInfoOpen && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-white/12 bg-[var(--bb-glass-solid-2)] p-6 sm:rounded-3xl">
            <div className="flex items-start justify-between gap-3">
              <div><p className="bb-eyebrow">Profil</p><h3 className="mt-1 text-xl font-semibold text-white">Mes informations</h3></div>
              <button aria-label="Fermer" className="bb-icon-btn" onClick={() => setProfileInfoOpen(false)} type="button"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {([
                ["firstName", "Prénom", "Jean"],
                ["lastName", "Nom", "Dupont"],
                ["phone", "Téléphone", "06 12 34 56 78"],
                ["addressLine1", "Adresse", "12 rue de la Paix"],
                ["postalCode", "Code postal", "71500"],
                ["city", "Ville", "Louhans"],
              ] as const).map(([key, label, placeholder]) => (
                <label className={cn("space-y-2", key === "addressLine1" && "sm:col-span-2")} key={key}>
                  <span className="text-xs uppercase tracking-[0.14em] text-white/45">{label}</span>
                  <input
                    className="bb-input"
                    onChange={(event) => setProfileInfoDraft((current) => ({ ...current, [key]: event.target.value }))}
                    placeholder={placeholder}
                    value={profileInfoDraft[key]}
                  />
                </label>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-white/45">Votre adresse e-mail reste l&apos;identifiant de votre espace. Contactez Bryan Cars pour la modifier.</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button className="bb-button-ghost justify-center" disabled={profileInfoBusy} onClick={() => setProfileInfoOpen(false)} type="button">Annuler</button>
              <button className="bb-button-brand justify-center" disabled={profileInfoBusy} onClick={() => void saveProfileInfo()} type="button">{profileInfoBusy ? "Enregistrement..." : "Enregistrer"}</button>
            </div>
          </div>
        </div>
      )}
      </>
    );
  }

  function renderHistoryView() {
    return (
      <section className="client-history mx-auto max-w-4xl space-y-5">
        {renderRecapTeaser()}
        {/* En-tete leger (titre + onglets), sans grosse carte de verre. */}
        <div className="bc-page-hero bb-rise">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="bc-kicker"><Clock3 className="h-4 w-4" /> Votre activité</p>
              <h1 className="bb-display mt-3 text-3xl font-black leading-tight text-white md:text-4xl">
                Suivi <span className="bb-text-gold">&amp; factures</span>
              </h1>
              <p className="bb-subtitle mt-1.5">
                Touche un rendez-vous pour le détail, la note ou les photos.
              </p>
            </div>

            <div className="bc-segmented grid-cols-2 lg:min-w-[360px]">
              <button
                className={cn(
                  "bc-segment",
                  historyTab === "mine" && "bc-segment-active",
                )}
                onClick={() => setHistoryTab("mine")}
                type="button"
              >
                Mes rendez-vous
              </button>
              <button
                className={cn(
                  "bc-segment",
                  historyTab === "community" && "bc-segment-active",
                )}
                onClick={() => setHistoryTab("community")}
                type="button"
              >
                Retours clients
              </button>
            </div>
          </div>
        </div>

        {historyTab === "mine" ? (
          <article className="bc-panel p-4 md:p-6">
            {/* Rangee unique : filtres + compteur (l'en-tete de page suffit). */}
            <div className="bc-segmented grid-cols-3">
              {(
                [
                  { key: "all", label: "Tous" },
                  { key: "requested", label: "En attente" },
                  { key: "done", label: "Effectués" },
                ] as const
              ).map((filter) => (
                <button
                  className={cn(
                    "bc-segment",
                    historyFilter === filter.key &&
                      "bc-segment-active",
                  )}
                  key={filter.key}
                  onClick={() => setHistoryFilter(filter.key)}
                  type="button"
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-right text-xs font-bold uppercase tracking-[0.14em] text-white/35">{filteredHistoryAppointments.length} fiche{filteredHistoryAppointments.length > 1 ? "s" : ""}</p>

            <div
              className={cn(
                "mt-6 grid gap-3",
                !appointmentsLoading && filteredHistoryAppointments.length > 0 && "bb-timeline",
              )}
            >
              {appointmentsLoading ? (
                <div className="bb-surface flex items-center gap-3 px-5 py-4 text-sm text-white/70">
                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                  Chargement des rendez-vous...
                </div>
              ) : filteredHistoryAppointments.length === 0 ? (
                <AppointmentsEmpty copy="Aucun rendez-vous pour ce filtre." />
              ) : (
                filteredHistoryAppointments.map((appointment) =>
                  renderAppointmentCard(appointment),
                )
              )}
            </div>
          </article>
        ) : (
          <div className="grid gap-4 xl:grid-cols-[1.02fr_0.98fr]">
            <article className="bb-surface p-6">
              <div className="bb-section-head">
                <div>
                  <p className="bb-eyebrow">Avis clients</p>
                  <h2 className="bb-display mt-2 text-2xl font-semibold text-white">Avis partages</h2>
                </div>
                <div className="bb-pill border-white/12 bg-white/[0.04] text-white/75">
                  {communityReviews.length} avis
                </div>
              </div>

              <div className="mt-6 grid gap-4">
                {communityLoading ? (
                  <div className="bb-surface flex items-center gap-3 px-5 py-4 text-sm text-white/70">
                    <Loader2 className="h-4 w-4 animate-spin text-accent" />
                    Chargement des avis clients...
                  </div>
                ) : communityReviews.length === 0 ? (
                  <AppointmentsEmpty copy="Dès qu'une prestation terminée contient une note ou un avis client, elle apparaît ici." />
                ) : (
                  communityReviews.map((item) => (
                    <article
                      className="rounded-[18px] border border-white/10 bg-white/[0.03] p-5"
                      key={item.id}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="bb-pill border-white/12 bg-white/[0.04] text-white/65">
                          {slotLabel(item.slot)}
                        </div>
                      </div>

                      <div className="mt-4 space-y-2">
                        <h3 className="text-xl font-semibold text-white">
                          {item.vehicleModel || "Véhicule détaillé"}
                        </h3>
                        <p className="text-sm text-white/55">
                          {formatDateFR(item.date)} · {slotWindowLabel(item.slot)} · {formatTimeHHMM(item.time)}
                        </p>
                      </div>

                      {item.userRating ? (
                        <div className="mt-4 flex items-center gap-3">
                          <RatingStars rating={item.userRating} />
                          <span className="text-sm font-semibold text-white">{item.userRating}/5</span>
                        </div>
                      ) : (
                        <div className="mt-4 rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm text-white/55">
                          Prestation partagée sans note étoilée
                        </div>
                      )}

                      {item.userReview && item.userReview.trim() !== "" && (
                        <p className="mt-4 text-sm leading-6 text-white/68">
                          &laquo; {item.userReview} &raquo;
                        </p>
                      )}
                    </article>
                  ))
                )}
              </div>
            </article>

            <article className="bb-surface p-6">
              <div className="bb-section-head">
                <div>
                  <p className="bb-eyebrow">Avis Google</p>
                  <h2 className="bb-display mt-2 text-2xl font-semibold text-white">Donner votre avis</h2>
                </div>
                <a
                  className="bb-button-brand"
                  href={GOOGLE_REVIEWS_URL}
                  rel="noreferrer"
                  target="_blank"
                >
                  Noter Bryan Cars
                  <ExternalLink className="ml-2 h-4 w-4" />
                </a>
              </div>
            </article>
          </div>
        )}

        {invoices.length > 0 && (
          <article className="bb-surface p-6">
            <div className="bb-section-head">
              <div>
                <p className="bb-eyebrow">Factures</p>
                <h2 className="bb-display mt-2 text-2xl font-semibold text-white">Mes factures</h2>
              </div>
            </div>
            <div className="mt-5 space-y-2">
              {invoices.map((inv) => (
                <Link
                  className="bb-hairline bb-hover-lift flex items-center gap-3 p-4"
                  key={inv.id}
                  to={`/card/${encodeURIComponent(slug)}/facture/${inv.id}`}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-accent/30 bg-accent/10 text-accentSoft">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{inv.label}</p>
                    <p className="text-xs text-white/45">
                      {inv.number}
                      {inv.paidAt
                        ? ` · ${new Date(inv.paidAt * 1000).toLocaleDateString("fr-FR")}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-bold text-accentSoft">
                      {(inv.amountCents / 100).toFixed(2).replace(".", ",")} €
                    </span>
                    <ArrowRight className="h-4 w-4 text-accent" />
                  </div>
                </Link>
              ))}
            </div>
          </article>
        )}
      </section>
    );
  }

  return (
    <div
      className="bb-shell client-shell ui"
      data-theme={accountTheme ?? undefined}
    >
      <input
        accept="image/*"
        className="hidden"
        multiple
        onChange={handleBookingImageSelection}
        ref={bookingImageInputRef}
        type="file"
      />
      <main className="bb-content relative space-y-5 md:space-y-6">
        {renderHeader()}

        {requestedView === "home" && renderPhotosRequestBanner()}
        {requestedView === "home" && renderPriceValidationBanner()}
        {(requestedView === "home" || (isPro && ["vehicles", "subscription"].includes(requestedView))) &&
          (isPro ? (
            renderProHomeView()
          ) : (
            <>
              <Overview
                firstName={clientData.firstName || clientData.fullName || ""}
                onAppointment={() => { if (upcomingAppointment) void openAppointmentModal(upcomingAppointment); }}
                onBook={() => navigateView("booking")}
                onQuote={() => setQuoteModalOpen(true)}
                onRewards={() => navigateView("shop")}
                onSubscription={() => navigateView("subscription")}
                points={clientData.bcPoints}
                quote={quoteState}
                subscriptions={subscriptions}
                upcoming={upcomingAppointment}
              />
              {renderEventTeaser()}
              {renderNotifBanner()}
            </>
          ))}
        {requestedView === "subscription" && !isPro && (
          <SubscriptionView
            card={slug}
            holder={clientData.fullName || clientData.firstName || "Client Bryan Cars"}
            initialPlan={query.get("plan") as PlanKey | null}
            onBook={() => navigateView("booking")}
            onChanged={() => setReloadToken((value) => value + 1)}
            subscriptions={subscriptions}
            vehicles={vehicles}
          />
        )}
        {requestedView === "booking" && renderBookingView()}
        {requestedView === "vehicles" && !isPro && renderVehiclesView()}
        {requestedView === "shop" &&
          (isPro ? (
            renderForfaitsView()
          ) : (
            <BenefitsDashboard
              busyKey={redeemingRewardKey}
              doubled={clientData.isFounder}
              formatDate={formatUnixDateTimeFR}
              onHistory={() => navigateView("history")}
              onRedeem={(reward) => { void redeemReward(reward); }}
              onSubscribe={() => navigateView("subscription")}
              pending={clientData.bcPending}
              points={clientData.bcPoints}
              redemptions={rewardRedemptions}
              rewards={rewardCatalog}
              statusLabel={rewardStatusLabel}
            />
          ))}
        {requestedView === "account" && renderAccountView()}
        {requestedView === "history" && renderHistoryView()}
      </main>

      <nav aria-label="Espace client" className="portal-tabs">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link aria-current={requestedView === item.view ? "page" : undefined} key={item.view} to={portalHref(item.view)}>
              <Icon aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {selectedAppointment && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 px-3 pb-3 pt-8 backdrop-blur-md md:items-center bb-backdrop-in"
          onClick={closeAppointmentModal}
        >
          <div
            className="bb-surface-strong max-h-[calc(100vh-1rem)] w-full max-w-4xl overflow-y-auto p-6 overscroll-contain md:p-7 bb-modal-panel"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className={cn("bb-pill", appointmentStatusClasses(selectedAppointment.status))}>
                    {appointmentStatusLabel(selectedAppointment.status)}
                  </div>
                  {selectedAppointment.eveDropOff && (
                    <div className="bb-pill border-white/12 bg-white/[0.04] text-white/65">Dépôt la veille au soir</div>
                  )}
                  <div className="bb-pill border-white/12 bg-white/[0.04] text-white/65">
                    {slotLabel(selectedAppointment.slot)}
                  </div>
                </div>

                <h3 className="bb-display mt-4 text-3xl font-semibold text-white">
                  {formatDateFR(selectedAppointment.date)}
                </h3>
                <p className="mt-2 text-sm text-white/60">
                  {slotWindowLabel(selectedAppointment.slot)} · {formatTimeHHMM(
                    selectedAppointment.time,
                  )} -{" "}
                  {selectedAppointment.vehicleModel || clientData.vehicleModel || "Véhicule"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start">
                {(selectedAppointment.status === "requested" ||
                  selectedAppointment.status === "confirmed") && (
                  <>
                    <button
                      className="bb-button-ghost"
                      onClick={() => downloadIcs(appointmentCalendarEvent(selectedAppointment))}
                      type="button"
                    >
                      <CalendarPlus className="mr-2 h-4 w-4" />
                      Ajouter a mon agenda
                    </button>
                    <a
                      className="bb-button-ghost"
                      href={googleCalendarUrl(appointmentCalendarEvent(selectedAppointment))}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Google
                    </a>
                    <button
                      className="bb-button-danger"
                      disabled={busyAction}
                      onClick={() =>
                        setCancelConfirm({
                          date: selectedAppointment.date,
                          slot: selectedAppointment.slot,
                        })
                      }
                      type="button"
                    >
                      Annuler le RDV
                    </button>
                  </>
                )}
                <button className="bb-button-ghost" onClick={closeAppointmentModal} type="button">
                  Fermer
                </button>
              </div>
            </div>

            {selectedAppointment.includedPlanName && (
              <p className="notice mt-6">
                <strong>0 €</strong>, compris dans votre abonnement {selectedAppointment.includedPlanName}.
              </p>
            )}

            {clientData.clientType !== "pro" && !selectedAppointment.includedPlanName && (
              <div className="mt-6 rounded-[18px] border border-accent/25 bg-accent/10 p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-accentSoft">
                      Validation tarif
                    </p>
                    <p className="mt-2 text-lg font-semibold text-white">
                      {selectedAppointment.priceStatus === "waiting_photos"
                        ? "L'admin demande des photos"
                        : selectedAppointment.priceStatus === "waiting_client_approval"
                          ? "Tarif a accepter"
                          : selectedAppointment.priceStatus === "waiting_payment"
                            ? "Paiement requis pour confirmer"
                            : selectedAppointment.priceStatus === "approved"
                              ? "Payé et confirmé"
                              : "Analyse admin en cours"}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-white/68">
                      {selectedAppointment.serviceItems.length > 0
                        ? `${selectedAppointment.serviceItems.length} prestation${selectedAppointment.serviceItems.length > 1 ? "s" : ""} dans votre panier`
                        : selectedAppointment.standardPriceCents != null
                          ? `Prestation: ${selectedAppointment.serviceLabel || "Detailing"} · Tarif standard: ${formatMoneyCents(selectedAppointment.standardPriceCents)}`
                        : "Devis personnalisé en cours d'étude"}
                      {selectedAppointment.approvedPriceCents != null
                        ? ` · Montant à payer: ${formatMoneyCents(selectedAppointment.approvedPriceCents)}`
                        : ""}
                      {selectedAppointment.photosRequestMessage
                        ? ` · ${selectedAppointment.photosRequestMessage}`
                        : ""}
                    </p>
                    {selectedAppointment.serviceItems.length > 0 && (
                      <div className="mt-3 rounded-[18px] border border-white/10 bg-black/20 p-3">
                        <p className="text-xs font-black uppercase tracking-[0.15em] text-accentSoft">Prestations demandées</p>
                        <div className="mt-2 space-y-1.5">
                          {selectedAppointment.serviceItems.map((service) => (
                            <p className="flex items-start gap-2 text-sm leading-5 text-white/70" key={service.key}>
                              <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{service.label}
                            </p>
                          ))}
                        </div>
                      </div>
                    )}
                    {selectedAppointment.priceStatus === "waiting_payment" && selectedAppointment.quoteExpiresAt && (
                      <p className="mt-3 text-xs font-semibold text-amber-200">
                        Devis et créneau réservés jusqu&apos;au {formatUnixDateTimeFR(selectedAppointment.quoteExpiresAt)}.
                      </p>
                    )}
                    {selectedAppointment.priceComment && (
                      <div className="mt-3 rounded-[18px] border border-white/12 bg-black/25 p-3">
                        <p className="text-xs uppercase tracking-[0.16em] text-accentSoft">
                          Note de l&apos;admin
                        </p>
                        <p className="mt-1 text-sm leading-6 text-white/72">
                          {selectedAppointment.priceComment}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 lg:min-w-[320px]">
                    {selectedAppointment.priceStatus === "waiting_payment" &&
                      selectedAppointment.approvedPriceCents != null && (
                        <button
                          className="bb-button-brand justify-center sm:col-span-2"
                          disabled={busyAction || !paymentsReady}
                          onClick={() => {
                            void startAppointmentCheckout();
                          }}
                          type="button"
                        >
                          <CreditCard className="mr-2 h-4 w-4" />
                          {busyAction
                            ? "Préparation..."
                            : paymentsReady
                              ? `Finaliser et payer ${formatMoneyCents(selectedAppointment.approvedPriceCents)}`
                              : "Paiement temporairement indisponible"}
                        </button>
                      )}
                    {selectedAppointment.priceStatus === "waiting_photos" && (
                      <>
                        <button
                          className="bb-button-ghost justify-center"
                          onClick={() => bookingImageInputRef.current?.click()}
                          type="button"
                        >
                          Ajouter photos
                        </button>
                        <button
                          className="bb-button-brand justify-center"
                          disabled={busyAction || bookingImageDrafts.length === 0}
                          onClick={() => {
                            void uploadSelectedAppointmentPhotos();
                          }}
                          type="button"
                        >
                          Envoyer
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {selectedAppointment.priceStatus === "waiting_photos" && bookingImageDrafts.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {bookingImageDrafts.map((draft) => (
                      <div className="overflow-hidden rounded-[18px] border border-white/10 bg-black/30" key={draft.id}>
                        <img alt={draft.file.name} className="h-24 w-full object-cover" src={draft.previewUrl} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="mt-6 grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
              <section className="space-y-4">
                <article className="rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                  <div className="flex items-center gap-3">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3 text-accent">
                      <Clock3 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">Commentaire de Bryan Cars</p>
                      <p
                        className={cn(
                          "mt-1 text-sm",
                          selectedAppointment.adminNote ? "leading-6 text-white/80" : "text-white/55",
                        )}
                      >
                        {selectedAppointment.adminNote
                          ? selectedAppointment.adminNote
                          : "Aucun commentaire laisse par le centre pour cette prestation."}
                      </p>
                    </div>
                  </div>
                </article>

                <article className="rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                  <div className="flex items-center gap-3">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3 text-sky-200">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">Lieu de prestation</p>
                      <p className="mt-1 text-sm text-white/55">
                        {locationLabel(selectedAppointment.location)}
                      </p>
                    </div>
                  </div>
                </article>
              </section>

              <section className="space-y-4">
                {(appointmentPhotosLoading || appointmentPhotos.length > 0) && (
                <article className="rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">Photos du véhicule</p>
                      <p className="mt-1 text-sm text-white/55">
                        Cliquez sur une image pour l'ouvrir en grand.
                      </p>
                    </div>
                    {appointmentPhotosLoading && (
                      <Loader2 className="h-4 w-4 animate-spin text-accent" />
                    )}
                  </div>

                  {(() => {
                    const openAll = (url: string) =>
                      openLightbox(
                        appointmentPhotos.map((entry) => ({
                          id: entry.id,
                          url: entry.url,
                          label: entry.label,
                        })),
                        url,
                      );
                    const tile = (photo: AppointmentPhoto) => (
                      <button
                        className="overflow-hidden rounded-[22px] border border-white/10 bg-black/30"
                        key={photo.id}
                        onClick={() => openAll(photo.url)}
                        type="button"
                      >
                        <img
                          alt={photo.label || "Photo rendez-vous"}
                          className="h-28 w-full object-cover transition duration-300 hover:scale-[1.04]"
                          src={photo.url}
                        />
                      </button>
                    );
                    const before = appointmentPhotos.filter((p) => p.category === "before");
                    const after = appointmentPhotos.filter((p) => p.category === "after");
                    const others = appointmentPhotos.filter(
                      (p) => p.category !== "before" && p.category !== "after",
                    );
                    const tagged = before.length > 0 || after.length > 0;
                    if (!tagged) {
                      return (
                        <div className="mt-5 grid gap-3 sm:grid-cols-3">
                          {appointmentPhotos.map(tile)}
                        </div>
                      );
                    }
                    const group = (label: string, list: AppointmentPhoto[]) =>
                      list.length === 0 ? null : (
                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-accentSoft">
                            {label}
                          </p>
                          <div className="grid gap-3 sm:grid-cols-3">{list.map(tile)}</div>
                        </div>
                      );
                    return (
                      <div className="mt-5 space-y-4">
                        {group("Avant", before)}
                        {group("Après", after)}
                        {group("Autres", others)}
                      </div>
                    );
                  })()}
                </article>
                )}

                {selectedAppointment.status === "done" && (
                <article
                  className="rounded-[18px] border border-white/10 bg-white/[0.03] p-5"
                  ref={reviewSectionRef}
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3 text-accent">
                      <Star className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">Votre avis</p>
                      <p className="mt-1 text-sm text-white/55">
                        {canReviewSelected
                          ? "Notez la prestation et laissez un commentaire si vous le souhaitez."
                          : "L'avis est disponible une fois la prestation terminée."}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2">
                    {Array.from({ length: 5 }).map((_, index) => {
                      const value = index + 1;
                      const active = reviewRating >= value;
                      return (
                        <button
                          className={cn(
                            "rounded-full p-1.5 transition duration-200",
                            canReviewSelected ? "hover:scale-110" : "cursor-default",
                          )}
                          disabled={!canReviewSelected}
                          key={value}
                          onClick={() => setReviewRating(value)}
                          type="button"
                        >
                          <Star
                            className={cn(
                              "h-5 w-5",
                              active ? "fill-accent text-accent" : "text-white/20",
                            )}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <textarea
                    className="bb-textarea mt-4"
                    disabled={!canReviewSelected}
                    onChange={(event) => setReviewText(event.target.value)}
                    placeholder="Votre ressenti sur l'accueil, la finition, le résultat..."
                    value={reviewText}
                  />

                  <div className="mt-4 flex flex-wrap gap-3">
                    {canReviewSelected ? (
                      <button
                        className="bb-button-brand"
                        disabled={savingReview}
                        onClick={() => {
                          void saveReview();
                        }}
                        type="button"
                      >
                        {savingReview ? "Enregistrement..." : "Enregistrer mon avis"}
                      </button>
                    ) : (
                      <div className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white/55">
                        Avis en lecture seule
                      </div>
                    )}

                    {selectedAppointment.userRating && !canReviewSelected && (
                      <div className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white/65">
                        Note actuelle: {selectedAppointment.userRating}/5
                      </div>
                    )}
                  </div>
                </article>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {vehicleModalOpen && (
        <div
          className="fixed inset-0 z-[54] flex items-end justify-center bg-black/80 px-3 pb-3 pt-8 backdrop-blur-md md:items-center bb-backdrop-in"
          onClick={closeVehicleModal}
        >
          <div
            className="bb-surface-strong max-h-[calc(100vh-1rem)] w-full max-w-2xl overflow-y-auto p-6 overscroll-contain md:p-7 bb-modal-panel"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="bb-eyebrow">
                  {vehicleModalMode === "create" ? "Nouveau véhicule" : "Modifier véhicule"}
                </p>
                <h3 className="bb-display mt-3 text-2xl font-semibold text-white">
                  {vehicleModalMode === "create"
                    ? "Ajouter un véhicule à votre compte"
                    : "Mettre à jour ce véhicule"}
                </h3>
              </div>
              <button
                className="bb-button-ghost"
                disabled={savingVehicle}
                onClick={closeVehicleModal}
                type="button"
              >
                Fermer
              </button>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-[18px] border border-dashed border-accent/30 bg-black/20 p-4 md:col-span-2">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="grid h-32 w-full shrink-0 place-items-center overflow-hidden rounded-[20px] border border-white/10 bg-[radial-gradient(circle_at_50%_35%,rgb(var(--bb-accent-rgb)/0.2),transparent_70%)] text-accent sm:w-48">
                    {vehicleDraft.imagePreviewUrl ? (
                      <img
                        alt="Aperçu du véhicule"
                        className="h-full w-full object-cover"
                        src={vehicleDraft.imagePreviewUrl}
                      />
                    ) : (
                      <CarFront className="h-14 w-14" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">Photo du véhicule</p>
                    <p className="mt-1 text-xs leading-5 text-white/50">
                      Optionnelle. Sans photo, un visuel générique est affiché.
                    </p>
                    <label className="bb-button-ghost mt-3 cursor-pointer px-4 py-2">
                      <Camera className="mr-2 h-4 w-4" />
                      Choisir une photo
                      <input
                        accept="image/*"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0] ?? null;
                          if (!file) return;
                          setVehicleDraft((current) => {
                            if (current.imageFile && current.imagePreviewUrl) {
                              URL.revokeObjectURL(current.imagePreviewUrl);
                            }
                            return {
                              ...current,
                              imageFile: file,
                              imagePreviewUrl: URL.createObjectURL(file),
                            };
                          });
                        }}
                        type="file"
                      />
                    </label>
                  </div>
                </div>
              </div>
              <label className="space-y-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">Nom affiche</span>
                <input
                  className="bb-input"
                  onChange={(event) =>
                    setVehicleDraft((current) => ({ ...current, label: event.target.value }))
                  }
                  placeholder="Ex: BMW familiale / Véhicule sociétaire"
                  value={vehicleDraft.label}
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">Modèle</span>
                <input
                  className="bb-input"
                  onChange={(event) =>
                    setVehicleDraft((current) => ({ ...current, model: event.target.value }))
                  }
                  placeholder="Ex: BMW M3"
                  value={vehicleDraft.model}
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Immatriculation
                </span>
                <input
                  className="bb-input"
                  onChange={(event) =>
                    setVehicleDraft((current) => ({ ...current, plate: event.target.value }))
                  }
                  placeholder="Ex: AB-123-CD"
                  value={vehicleDraft.plate}
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                className="bb-button-brand"
                disabled={savingVehicle}
                onClick={() => {
                  void saveVehicle();
                }}
                type="button"
              >
                {savingVehicle ? "Enregistrement..." : "Enregistrer"}
              </button>
              <button
                className="bb-button-ghost"
                disabled={savingVehicle}
                onClick={closeVehicleModal}
                type="button"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {contactModalOpen && (
        <div
          className="fixed inset-0 z-[56] flex items-end justify-center bg-black/80 px-3 pb-3 pt-8 backdrop-blur-md md:items-center bb-backdrop-in"
          onClick={() => setContactModalOpen(false)}
        >
          <div
            className="bb-surface-strong max-h-[calc(100vh-1rem)] w-full max-w-xl overflow-y-auto p-6 overscroll-contain md:p-7 bb-modal-panel"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="bb-eyebrow">Contact</p>
                <h3 className="bb-display mt-3 text-2xl font-semibold text-white">Joindre Bryan Cars rapidement</h3>
                <p className="mt-2 text-sm leading-6 text-white/65">
                  Le contact et les accès utiles sont regroupés ici pour ne plus surcharger la carte client.
                </p>
              </div>
              <button
                className="bb-button-ghost h-11 w-11 rounded-full px-0"
                onClick={() => setContactModalOpen(false)}
                type="button"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 grid gap-3">
              <a className="bb-button-brand justify-center" href={PHONE_URL}>
                <Phone className="mr-2 h-4 w-4" />
                Appeler Bryan Cars
              </a>
              <a className="bb-button-ghost justify-center" href={WHATSAPP_URL} rel="noreferrer" target="_blank">
                <MessageCircle className="mr-2 h-4 w-4" />
                WhatsApp direct
              </a>
              <a
                className="bb-button-ghost justify-center"
                href={GOOGLE_REVIEWS_URL}
                rel="noreferrer"
                target="_blank"
              >
                <Star className="mr-2 h-4 w-4" />
                Laisser un avis Google
              </a>
              <Link
                className="bb-button-ghost justify-center"
                to={`/card/${encodeURIComponent(slug)}/conditions`}
              >
                <ShieldCheck className="mr-2 h-4 w-4" />
                Voir le règlement
              </Link>
            </div>
          </div>
        </div>
      )}

      {recapOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/85 px-3 pb-3 pt-8 backdrop-blur-md md:items-center bb-backdrop-in"
          onClick={() => setRecapOpen(false)}
        >
          <div
            className="bb-surface-strong bb-gold-frame bb-modal-panel w-full max-w-lg overflow-y-auto p-6 md:p-8"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="bb-eyebrow flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  Mon année {recapData?.year ?? new Date().getFullYear()}
                </p>
                <h3 className="bb-display mt-2 text-2xl font-semibold text-white">
                  Ton année Bryan Cars
                </h3>
              </div>
              <button
                className="bb-button-ghost h-10 w-10 rounded-full px-0"
                onClick={() => setRecapOpen(false)}
                type="button"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {recapLoading ? (
              <div className="mt-6 flex items-center gap-3 text-sm text-white/70">
                <Loader2 className="h-4 w-4 animate-spin text-accent" />
                Calcul de ton année...
              </div>
            ) : recapData && recapData.visits > 0 ? (
              <>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  {[
                    { label: "Prestations", value: recapData.visits },
                    { label: "Montant réglé", value: formatMoneyCents(recapData.amountPaidCents) },
                    { label: "BC'Coins gagnés", value: recapData.bcEarned },
                    { label: "Véhicules choyes", value: recapData.vehicles },
                    { label: "Avis laisses", value: recapData.reviews },
                    { label: "Photos", value: recapData.photos },
                  ].map((stat) => (
                    <div
                      className="rounded-[20px] border border-accent/20 bg-accent/[0.06] p-4 text-center"
                      key={stat.label}
                    >
                      <p className="text-3xl font-extrabold tabular-nums text-accentSoft">
                        {stat.value}
                      </p>
                      <p className="mt-1 text-xs uppercase tracking-[0.14em] text-white/50">
                        {stat.label}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-5 text-center text-sm leading-6 text-white/65">
                  Merci pour ta confiance. On garde ta voiture impeccable !
                </p>
              </>
            ) : (
              <p className="mt-6 text-sm leading-6 text-white/70">
                Pas encore de prestation cette année. Réservé ton premier detailing et reviens
                admirer ton récap !
              </p>
            )}
          </div>
        </div>
      )}

      {notifPromptOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 px-3 pb-3 pt-8 backdrop-blur-md md:items-center bb-backdrop-in"
          onClick={dismissNotifPrompt}
        >
          <div
            className="bb-surface-strong w-full max-w-md overflow-y-auto p-6 overscroll-contain md:p-7 bb-modal-panel"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="grid h-12 w-12 place-items-center rounded-2xl border border-accent/50 bg-accent/18 text-accentSoft">
              <Bell className="h-6 w-6" />
            </div>
            <h3 className="bb-display mt-4 text-2xl font-semibold text-white">
              Activez les notifications
            </h3>
            <p className="mt-2 text-sm leading-6 text-white/65">
              Sois prévenu en temps réel : confirmation de rendez-vous, prestation terminée, avis a
              laisser et événements. Tu peux les désactiver à tout moment.
            </p>
            <div className="mt-6 grid gap-3">
              <button
                className="bb-button-brand justify-center"
                disabled={pushBusy}
                onClick={() => {
                  void (async () => {
                    await handleEnablePush();
                    dismissNotifPrompt();
                  })();
                }}
                type="button"
              >
                <Bell className="mr-2 h-4 w-4" />
                {pushBusy ? "Activation..." : "Activer les notifications"}
              </button>
              <button className="bb-button-ghost justify-center" onClick={dismissNotifPrompt} type="button">
                Plus tard
              </button>
            </div>
          </div>
        </div>
      )}

      {reviewBoxOpen && reviewBoxResult && (
        <CaseOpeningModal
          caseItem={{
            id: -2,
            multiplier: 1,
            status: "pending",
            rewardTier: null,
            rewardBc: null,
            createdAt: 0,
            openedAt: null,
          }}
          eyebrow="Avis Google"
          onClose={() => {
            setReviewBoxOpen(false);
            setReviewBoxResult(null);
          }}
          onSpinEnd={() => undefined}
          reelRef={reviewReelRef}
          result={reviewBoxResult}
          rewardUnit="goodie"
          deliveryNote={reviewBoxDeliveryNote}
          title="Box merci"
        />
      )}

      {renderEventModal()}

      {eventBoxOpen && eventBoxResult && (
        <CaseOpeningModal
          caseItem={{
            id: -3,
            multiplier: 1,
            status: "pending",
            rewardTier: null,
            rewardBc: null,
            createdAt: 0,
            openedAt: null,
          }}
          eyebrow="Participation"
          onClose={() => {
            setEventBoxOpen(false);
            setEventBoxResult(null);
          }}
          onSpinEnd={() => undefined}
          reelRef={eventReelRef}
          result={eventBoxResult}
          rewardUnit="goodie"
          deliveryNote={eventBoxDeliveryNote}
          title="Box de consolation"
        />
      )}

      <ImageLightbox
        currentUrl={lightboxUrl}
        images={lightboxImages}
        onChange={setLightboxUrl}
        onClose={() => setLightboxUrl(null)}
      />

      {renderAssistant()}

      {renderQuoteModal()}

      {/* Confirmation d'annulation (evite les annulations accidentelles) */}
      {cancelConfirm && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setCancelConfirm(null)}
          />
          <div className="relative w-full max-w-sm rounded-3xl border border-white/12 bg-[var(--bb-glass-solid-2)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
            <h3 className="text-lg font-semibold text-white">Annuler ce rendez-vous ?</h3>
            <p className="mt-2 text-sm leading-6 text-white/60">
              Le créneau sera libéré et redevient disponible. Vous pourrez toujours
              reprendre un nouveau rendez-vous ensuite.
            </p>
            <div className="mt-5 grid gap-2">
              <button
                className="bb-button-danger justify-center"
                disabled={busyAction}
                onClick={() => {
                  const target = cancelConfirm;
                  setCancelConfirm(null);
                  closeAppointmentModal();
                  if (target) void cancel(target.date, target.slot);
                }}
                type="button"
              >
                {busyAction ? "Annulation..." : "Oui, annuler le rendez-vous"}
              </button>
              <button
                className="bb-button-ghost justify-center"
                disabled={busyAction}
                onClick={() => setCancelConfirm(null)}
                type="button"
              >
                Garder mon rendez-vous
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 md:bottom-5">
          <div className="rounded-full border border-white/10 bg-black/80 px-4 py-3 text-sm text-white shadow-2xl backdrop-blur-md">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
