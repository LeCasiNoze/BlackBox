import { InterfaceMotion, ActiveNavIndicator } from "../components/InterfaceMotion";
import { MediaDialog } from "../components/MediaDialog";
import * as React from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  BarChart3,
  Bell,
  BellRing,
  CalendarClock,
  CalendarPlus,
  Camera,
  CarFront,
  CheckCircle2,
  Clock3,
  Coins,
  Copy,
  Crown,
  Download,
  ExternalLink,
  FileText,
  Gift,
  Inbox,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Menu,
  PencilLine,
  Phone,
  Plus,
  Repeat,
  Search,
  Settings,
  Sparkles,
  Trophy,
  Truck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { ImageLightbox, type LightboxImage } from "../components/ImageLightbox";
import { InstallAppButton } from "../components/InstallAppButton";
import { DrawModal } from "../components/DrawModal";
import { QrCodeImage } from "../components/QrCodeImage";
import { APP_VERSION, PATCH_NOTES } from "../lib/patchNotes";
import { AdminSubscriptions, type SubscriptionOverview } from "../subscription/AdminSubscriptions";
import { isLive, longDate, type Subscription } from "../subscription/types";
import { downloadIcs, googleCalendarUrl, type CalendarEvent } from "../lib/calendar";
import {
  adminPushPermission,
  adminPushSupported,
  checkAdminPushServerStatus,
  enableAdminPush,
} from "../lib/adminPush";
import {
  appointmentDateTime,
  appointmentStatusClasses,
  appointmentStatusLabel,
  cn,
  dateBlockParts,
  formatDateFR,
  formatTimeHHMM,
  formatUnixDateTimeFR,
  locationLabel,
  normalizeAppointmentSlot,
  normalizePhoneForTel,
  slotLabel,
  slotWindowLabel,
  unixToDateInputValue,
  type AppointmentLocation,
  type AppointmentSlot,
  type AppointmentStatus,
} from "../lib/portal";

type AdminClient = {
  id: number;
  slug: string;
  cardCode: string | null;
  firstName: string | null;
  lastName: string | null;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  clientType: "bbx" | "data" | "pro";
  isFounder: boolean;
  founderLifetime: boolean;
  founderMediaUrl: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  postalCode: string | null;
  city: string | null;
  vehicleModel: string | null;
  vehiclePlate: string | null;
  termsAcceptedAt: number | null;
  welcomeEmailSentAt: number | null;
  bcPoints: number;
  founderUntil: number | null;
  reviewBoxRewardLabel: string | null;
  notes: string | null;
  createdAt: number;
  updatedAt: number;
};

type AdminEvent = {
  id: number;
  title: string;
  description: string | null;
  audience: string;
  startsAt: number | null;
  endsAt: number | null;
  isActive: boolean;
  requireInstagram: boolean;
  requireTiktok: boolean;
  requireFacebook: boolean;
  requireReview: boolean;
  conditionsText: string | null;
  conditionsLink: string | null;
  prizeKind: string;
  prizeText: string | null;
  prizeInappType: string | null;
  prizeInappAmount: number | null;
  consolationEnabled: boolean;
  winnerClientId: number | null;
  winnerName: string | null;
  drawnAt: number | null;
  participants: number;
  drawNames?: string[];
  drawHistory?: Array<{ drawnAt: number; participantCount: number; winners: string[] }>;
};

type AdminStats = {
  year: number;
  monthIndex: number;
  revenueCents: number;
  payments: number;
  appointments: { requested: number; confirmed: number; done: number; cancelled: number };
  appointmentsTotal: number;
  activeSubscriptions: number;
  monthlyRecurringCents: number;
  bcDistributed: number;
  newClients: number;
  totalClients: number;
  totalFounders: number;
  activeEvents: number;
};

type AdminRetentionCohort = {
  total: number;
  withVisit: number;
  active90: number;
  repeat: number;
};

type LandingStats = {
  year: number;
  monthIndex: number;
  totalPageviews: number;
  totalUniqueVisitors: number;
  monthPageviews: number;
  monthUniqueVisitors: number;
  pageviews24h: number;
  uniqueVisitors24h: number;
  eventBreakdown: Record<string, { total: number; uniques: number }>;
  devisClicksUniques: number;
  loginClicksUniques: number;
};

type AdminAnalytics = {
  funnel: { requested: number; used: number; rate: number };
  retention: { bbx: AdminRetentionCohort; founders: AdminRetentionCohort };
  heatmap: Record<string, number>;
};

type AdminEventParticipant = {
  clientId: number;
  clientName: string | null;
  cardCode: string | null;
  isFounder: boolean;
  tickets: number;
  consolationReward: string | null;
  consolationLabel: string | null;
  createdAt: number;
};

type EventDraft = {
  id: number | null;
  title: string;
  description: string;
  audience: string;
  startsAt: string;
  endsAt: string;
  conditionsText: string;
  conditionsLink: string;
  prizeKind: string;
  prizeText: string;
  prizeInappType: string;
  prizeInappAmount: string;
  isActive: boolean;
  consolationEnabled: boolean;
};

type AdminGoodie = {
  id: number;
  clientId: number;
  clientName: string | null;
  clientSlug: string | null;
  source: string;
  rewardKey: string;
  rewardLabel: string;
  status: string;
  createdAt: number;
  honoredAt: number | null;
};

function emptyEventDraft(): EventDraft {
  return {
    id: null,
    title: "",
    description: "",
    audience: "global",
    startsAt: "",
    endsAt: "",
    conditionsText: "",
    conditionsLink: "",
    prizeKind: "text",
    prizeText: "",
    prizeInappType: "bc",
    prizeInappAmount: "1",
    isActive: true,
    consolationEnabled: true,
  };
}

type AdminAppointment = {
  id: number;
  clientId: number;
  vehicleId: number | null;
  date: string;
  slot: AppointmentSlot | null;
  time: string | null;
  status: AppointmentStatus;
  clientNote: string | null;
  adminNote: string | null;
  userRating: number | null;
  userReview: string | null;
  cleanlinessRating: CleanlinessRating | null;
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
  priceComment: string | null;
  serviceKey: string | null;
  serviceLabel: string | null;
  serviceItems: Array<{ key: string; category: string; label: string; founderOnly: boolean }>;
  standardPriceCents: number | null;
  approvedPriceCents: number | null;
  amountPaidCents: number;
  paidAt: number | null;
  quoteExpiresAt: number | null;
  photosRequestedAt: number | null;
  photosRequestMessage: string | null;
  bcPointsAwarded: boolean;
  createdAt: number;
  updatedAt: number;
  clientName: string | null;
  vehicleLabel: string | null;
  vehicleModel: string | null;
  vehiclePlate: string | null;
  location: AppointmentLocation | null;
  includedPlanName: string | null;
  eveDropOff: boolean;
  goodies?: string[];
};

type CleanlinessRating =
  | "very_clean"
  | "correct"
  | "dirty"
  | "very_dirty"
  | "reset_recommended";

type CanonicalCleanlinessRating = "very_clean" | "correct" | "dirty";
type ServiceLevel = "clean" | "correct" | "dirty";

type AdminAppointmentPhoto = {
  id: number;
  url: string;
  caption: string | null;
  isCover: boolean;
  isPublic: boolean;
  category?: "before" | "after" | null;
};

type AdminAppointmentPhotosResponse = {
  ok: boolean;
  photos: AdminAppointmentPhoto[];
};

type AdminAppointmentPhotoCreateResponse = {
  ok: boolean;
  photo: AdminAppointmentPhoto | null;
};

type AdminVehicle = {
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

type CleanlinessSummary = {
  total: number;
  averageScore: number | null;
};

type ClientDetailResponse = {
  ok: boolean;
  client: AdminClient;
  vehicles: AdminVehicle[];
  appointments: AdminAppointment[];
  rewardRedemptions: RewardRedemption[];
  cleanliness: CleanlinessSummary;
  subscriptions: Subscription[];
};

type ListClientsResponse = {
  ok: boolean;
  clients: AdminClient[];
};

type ListAppointmentsResponse = {
  ok: boolean;
  appointments: AdminAppointment[];
};

type ProfileDraft = {
  firstName: string;
  lastName: string;
  company: string;
  email: string;
  phone: string;
  clientType: "bbx" | "data" | "pro";
  isFounder: boolean;
  sendWelcomeEmail: boolean;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  city: string;
  vehicleModel: string;
  vehiclePlate: string;
  notes: string;
};

type AdminSection =
  | "home"
  | "appointments"
  | "delivery"
  | "devis"
  | "subscriptions"
  | "sales"
  | "archives"
  | "clients"
  | "stats"
  | "events"
  | "comms"
  | "settings";

const ADMIN_NAV_ITEMS: Array<{
  key: AdminSection;
  label: string;
  shortLabel: string;
  icon: typeof Sparkles;
}> = [
  { key: "home", label: "Hall", shortLabel: "Hall", icon: Sparkles },
  { key: "appointments", label: "Agenda", shortLabel: "Agenda", icon: CalendarClock },
  { key: "delivery", label: "Livraison", shortLabel: "Livraison", icon: Truck },
  { key: "devis", label: "Devis", shortLabel: "Devis", icon: FileText },
  { key: "subscriptions", label: "Abonnements", shortLabel: "Abos", icon: Repeat },
  { key: "sales", label: "Prépa vente", shortLabel: "Vente", icon: CarFront },
  { key: "archives", label: "Archives", shortLabel: "Archives", icon: Archive },
  { key: "clients", label: "Clients", shortLabel: "Clients", icon: Users },
  { key: "stats", label: "Stats", shortLabel: "Stats", icon: BarChart3 },
  { key: "events", label: "Événements", shortLabel: "Events", icon: Trophy },
  { key: "comms", label: "Emails", shortLabel: "Emails", icon: Mail },
  { key: "settings", label: "Réglages", shortLabel: "Réglages", icon: Settings },
];

type AdminQuote = {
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
  answeredAt: number | null;
  paidAt: number | null;
  appointmentId: number | null;
  convertedAt: number | null;
  refusalReason: string | null;
  refusalComment: string | null;
  vehicle: { id: number | null; label: string | null; model: string | null; plate: string | null };
  vehicleConditionScore: number | null;
  photos: string[];
  subscriber: { planName: string; priceCents: number } | null;
  serviceItems: Array<{ key: string; category: string; label: string; founderOnly: boolean }>;
  client: {
    id: number;
    fullName: string;
    slug: string | null;
    cardCode: string | null;
    clientType: string;
    isFounder: boolean;
    phone: string | null;
    email: string | null;
    vehicleModel: string | null;
    vehiclePlate: string | null;
  };
};

type AdminPartnerOrder = {
  id: number;
  partnerLabel: string | null;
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
  vehicleDetails: string | null;
  photos: string[];
  paidAt: number | null;
  createdAt: number;
};

const CLEANLINESS_OPTIONS: Array<{
  value: CanonicalCleanlinessRating;
  label: string;
  tone: string;
}> = [
  { value: "very_clean", label: "Propre", tone: "border-emerald-400/35 bg-emerald-300/10 text-emerald-100" },
  { value: "correct", label: "Correct", tone: "border-lime-400/30 bg-lime-300/10 text-lime-100" },
  { value: "dirty", label: "Sale", tone: "border-amber-400/35 bg-amber-300/10 text-amber-100" },
];

function formatMoneyCents(cents: number | null | undefined) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(Number(cents || 0) / 100);
}

function quoteRefusalLabel(reason: string | null) {
  return ({
    trop_cher: "Tarif trop élevé / hors budget",
    delai_incompatible: "Délai ou disponibilité incompatible",
    autre_prestataire: "Choix d'un autre prestataire",
    changement_avis: "Changement d'avis",
    autre: "Autre raison",
  } as Record<string, string>)[reason || ""] || reason || "Autre raison";
}

function normalizeCleanlinessRating(
  rating: CleanlinessRating | null | undefined,
): CanonicalCleanlinessRating | null {
  if (!rating) return null;
  if (rating === "very_dirty" || rating === "reset_recommended") {
    return "dirty";
  }
  if (rating === "very_clean" || rating === "correct" || rating === "dirty") {
    return rating;
  }
  return null;
}

function defaultProfileDraft(): ProfileDraft {
  return {
    firstName: "",
    lastName: "",
    company: "",
    email: "",
    phone: "",
    clientType: "bbx",
    isFounder: false,
    sendWelcomeEmail: true,
    addressLine1: "",
    addressLine2: "",
    postalCode: "",
    city: "",
    vehicleModel: "",
    vehiclePlate: "",
    notes: "",
  };
}

function profileDraftFromClient(client: AdminClient): ProfileDraft {
  return {
    firstName: client.firstName ?? "",
    lastName: client.lastName ?? "",
    company: client.company ?? "",
    email: client.email ?? "",
    phone: client.phone ?? "",
    clientType: client.clientType ?? "bbx",
    isFounder: !!client.founderLifetime,
    sendWelcomeEmail: false,
    addressLine1: client.addressLine1 ?? "",
    addressLine2: client.addressLine2 ?? "",
    postalCode: client.postalCode ?? "",
    city: client.city ?? "",
    vehicleModel: client.vehicleModel ?? "",
    vehiclePlate: client.vehiclePlate ?? "",
    notes: client.notes ?? "",
  };
}

function cleanlinessLabel(rating: CleanlinessRating | null | undefined) {
  return (
    CLEANLINESS_OPTIONS.find(
      (option) => option.value === normalizeCleanlinessRating(rating),
    )?.label || "Non note"
  );
}

function cleanlinessTone(rating: CleanlinessRating | null | undefined) {
  return (
    CLEANLINESS_OPTIONS.find(
      (option) => option.value === normalizeCleanlinessRating(rating),
    )?.tone ||
    "border-white/12 bg-white/[0.04] text-white/70"
  );
}

function cleanlinessAverageRating(
  averageScore: number | null | undefined,
): CanonicalCleanlinessRating | null {
  if (averageScore == null) return null;
  if (averageScore >= 2.5) return "very_clean";
  if (averageScore >= 1.5) return "correct";
  return "dirty";
}

function fullClientName(client: AdminClient | null) {
  if (!client) return "Client non sélectionné";
  return (
    client.fullName ||
    `${client.firstName || ""} ${client.lastName || ""}`.trim() ||
    "Client"
  );
}

function previewText(value: string | null, fallback: string) {
  if (!value) return fallback;
  return value.length > 140 ? `${value.slice(0, 140)}...` : value;
}

function sortAppointments(
  appointments: AdminAppointment[],
  direction: "asc" | "desc" = "desc",
) {
  const next = [...appointments];
  next.sort((left, right) => {
    const diff =
      appointmentDateTime(left).getTime() - appointmentDateTime(right).getTime();
    return direction === "asc" ? diff : -diff;
  });
  return next;
}

function appointmentNeedsTreatment(appointment: AdminAppointment) {
  return appointment.status === "requested" || appointment.status === "confirmed";
}

function pickDefaultAdminAppointment(appointments: AdminAppointment[]) {
  const sortedAsc = sortAppointments(appointments, "asc");
  const sortedDesc = sortAppointments(appointments, "desc");
  const now = Date.now();

  const nearestUpcomingUntreated =
    sortedAsc.find(
      (appointment) =>
        appointmentNeedsTreatment(appointment) &&
        appointmentDateTime(appointment).getTime() >= now,
    ) ?? null;

  if (nearestUpcomingUntreated) {
    return nearestUpcomingUntreated;
  }

  const nearestUpcomingActive =
    sortedAsc.find(
      (appointment) =>
        appointment.status !== "cancelled" &&
        appointment.status !== "done" &&
        appointmentDateTime(appointment).getTime() >= now,
    ) ?? null;

  if (nearestUpcomingActive) {
    return nearestUpcomingActive;
  }

  const latestUntreated = sortedDesc.find((appointment) => appointmentNeedsTreatment(appointment)) ?? null;
  if (latestUntreated) {
    return latestUntreated;
  }

  return sortedDesc[0] ?? null;
}

function appointmentSearchText(appointment: AdminAppointment) {
  return [
    appointment.clientName,
    appointment.vehicleModel,
    appointment.vehiclePlate,
    appointment.date,
    appointment.slot ? slotLabel(normalizeAppointmentSlot(appointment.slot, appointment.time)) : null,
    appointment.time,
    appointment.location,
    appointment.adminNote,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function appointmentSlot(appointment: AdminAppointment) {
  return normalizeAppointmentSlot(appointment.slot, appointment.time);
}

function appointmentPrimaryAction(status: AppointmentStatus) {
  switch (status) {
    case "requested":
      return "Confirmer le créneau";
    case "confirmed":
      return "Marquer comme effectué";
    case "done":
      return "Prestation terminée";
    case "cancelled":
      return "Rendez-vous annulé";
    default:
      return "Mettre à jour";
  }
}

function appointmentWorkflowActions(status: AppointmentStatus) {
  if (status === "requested") {
    return {
      primary: {
        label: "Confirmer",
        nextStatus: "confirmed" as AppointmentStatus,
        icon: CheckCircle2,
        className: "bb-button-brand justify-center",
        disabled: false,
      },
      secondary: {
        label: "Refuser",
        nextStatus: "cancelled" as AppointmentStatus,
        icon: XCircle,
        className: "bb-button-danger justify-center",
        disabled: false,
      },
    };
  }

  if (status === "confirmed") {
    return {
      primary: {
        label: "Marquer effectué",
        nextStatus: "done" as AppointmentStatus,
        icon: CheckCircle2,
        className: "bb-button-brand justify-center",
        disabled: false,
      },
      secondary: {
        label: "Déconfirmer",
        nextStatus: "requested" as AppointmentStatus,
        icon: Clock3,
        className: "bb-button-ghost justify-center",
        disabled: false,
      },
    };
  }

  if (status === "done") {
    return {
      primary: {
        label: "Effectué",
        nextStatus: "done" as AppointmentStatus,
        icon: CheckCircle2,
        className: "bb-button-brand justify-center opacity-70",
        disabled: true,
      },
      secondary: {
        label: "Repasser en attente",
        nextStatus: "requested" as AppointmentStatus,
        icon: Clock3,
        className: "bb-button-ghost justify-center",
        disabled: false,
      },
    };
  }

  return {
    primary: {
      label: "Repasser en attente",
      nextStatus: "requested" as AppointmentStatus,
      icon: Clock3,
      className: "bb-button-brand justify-center",
      disabled: false,
    },
    secondary: {
      label: "Confirmer",
      nextStatus: "confirmed" as AppointmentStatus,
      icon: CheckCircle2,
      className: "bb-button-ghost justify-center",
      disabled: false,
    },
  };
}

function groupAppointmentsByDate(appointments: AdminAppointment[]) {
  const groups = new Map<string, AdminAppointment[]>();

  appointments.forEach((appointment) => {
    const current = groups.get(appointment.date);
    if (current) {
      current.push(appointment);
    } else {
      groups.set(appointment.date, [appointment]);
    }
  });

  return Array.from(groups.entries()).map(([date, items]) => ({
    date,
    items: sortAppointments(items, "asc"),
  }));
}

export function AdminDashboardPage() {
  const location = useLocation();
  const [clients, setClients] = React.useState<AdminClient[]>([]);
  const [clientsLoading, setClientsLoading] = React.useState(true);
  const [clientsError, setClientsError] = React.useState<string | null>(null);

  const [selectedClientId, setSelectedClientId] = React.useState<number | null>(null);
  const [selectedClient, setSelectedClient] =
    React.useState<ClientDetailResponse | null>(null);
  const [clientLoading, setClientLoading] = React.useState(false);

  const [globalAppointments, setGlobalAppointments] = React.useState<AdminAppointment[]>(
    [],
  );
  const [globalAppointmentsLoading, setGlobalAppointmentsLoading] = React.useState(true);

  const [busyAction, setBusyAction] = React.useState(false);
  const [busyPoints, setBusyPoints] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [refreshToken, setRefreshToken] = React.useState(0);
  const [clientTypeFilter, setClientTypeFilter] = React.useState<
    "bbx" | "founder" | "pro" | "all"
  >("bbx");
  const [exportingData, setExportingData] = React.useState(false);
  const [pointsDeltaDraft, setPointsDeltaDraft] = React.useState("100");
  const [pushPermission, setPushPermission] = React.useState<
    NotificationPermission | "unsupported"
  >(() => adminPushPermission());
  const [pushBusy, setPushBusy] = React.useState(false);
  const [pushTestBusy, setPushTestBusy] = React.useState(false);
  const [pushServerSubscribed, setPushServerSubscribed] = React.useState<boolean | null>(null);
  // Le navigateur peut afficher "granted" alors que la ligne d'abonnement a ete
  // supprimee en base (endpoint expire) : on ne considere actif que si les deux
  // signaux concordent.
  const pushEffectivelyActive = pushPermission === "granted" && pushServerSubscribed !== false;

  const [filterClientQuery, setFilterClientQuery] = React.useState("");
  const deferredClientQuery = React.useDeferredValue(filterClientQuery);

  const [appointmentQuery, setAppointmentQuery] = React.useState("");
  const deferredAppointmentQuery = React.useDeferredValue(appointmentQuery);

  // L'onglet agenda/livraison est pilote par la section de navigation (URL).
  const boardTab: "agenda" | "livraison" = location.pathname.startsWith("/admin/delivery")
    ? "livraison"
    : "agenda";
  const [archiveTab, setArchiveTab] = React.useState<"quotes" | "deliveries">("quotes");
  const [selectedArchivedQuoteId, setSelectedArchivedQuoteId] = React.useState<number | null>(null);
  // Liste complete par jour repliee par defaut (divulgation progressive) :
  // les demandes en attente + le panneau de traitement suffisent au quotidien.
  const [fullListOpen, setFullListOpen] = React.useState(false);

  const [selectedAppointmentId, setSelectedAppointmentId] =
    React.useState<number | null>(null);
  const [highlightAppointmentId, setHighlightAppointmentId] =
    React.useState<number | null>(null);
  const [noteDrafts, setNoteDrafts] = React.useState<Record<number, string>>({});
  const [cleanlinessDrafts, setCleanlinessDrafts] = React.useState<
    Record<number, CleanlinessRating | null>
  >({});
  const [customPriceDrafts, setCustomPriceDrafts] = React.useState<Record<number, string>>({});
  const [vehiclePhotoBusyId, setVehiclePhotoBusyId] = React.useState<number | null>(null);
  const [photoRequestDrafts, setPhotoRequestDrafts] = React.useState<Record<number, string>>({});
  const [priceCommentDrafts, setPriceCommentDrafts] = React.useState<Record<number, string>>({});

  const [stagedPhotos, setStagedPhotos] = React.useState<Array<{ file: File; url: string }>>([]);
  const [currentPhotos, setCurrentPhotos] = React.useState<AdminAppointmentPhoto[]>([]);
  const [photosLoading, setPhotosLoading] = React.useState(false);
  const [lightboxUrl, setLightboxUrl] = React.useState<string | null>(null);
  const [lightboxImages, setLightboxImages] = React.useState<LightboxImage[]>([]);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const appointmentWorkspaceRef = React.useRef<HTMLElement | null>(null);
  const appointmentListRef = React.useRef<HTMLElement | null>(null);
  const pendingRef = React.useRef<HTMLDivElement | null>(null);
  const isFirstLoad = React.useRef(true);

  const [profileModalOpen, setProfileModalOpen] = React.useState(false);
  const [profileMode, setProfileMode] = React.useState<"edit" | "new">("edit");
  const [profileSubmitting, setProfileSubmitting] = React.useState(false);
  const [profileDraft, setProfileDraft] = React.useState<ProfileDraft | null>(null);
  const [founderMediaFile, setFounderMediaFile] = React.useState<File | null>(null);

  const [events, setEvents] = React.useState<AdminEvent[]>([]);
  const [drawEvent, setDrawEvent] = React.useState<AdminEvent | null>(null);
  const [drawNamesDraft, setDrawNamesDraft] = React.useState<Record<number, string>>({});
  const [eventDraft, setEventDraft] = React.useState<EventDraft | null>(null);
  const [eventBusy, setEventBusy] = React.useState(false);
  const [participantsByEvent, setParticipantsByEvent] = React.useState<
    Record<number, AdminEventParticipant[]>
  >({});
  const [openParticipantsEventId, setOpenParticipantsEventId] = React.useState<number | null>(null);
  const [participantsBusy, setParticipantsBusy] = React.useState(false);
  const [goodies, setGoodies] = React.useState<AdminGoodie[]>([]);
  const [goodieFilter, setGoodieFilter] = React.useState<"pending" | "honored">("pending");
  const [goodiePending, setGoodiePending] = React.useState(0);
  // Devis : liste + brouillons de prix en euros / commentaire par demande.
  const [quotes, setQuotes] = React.useState<AdminQuote[]>([]);
  const [subscriptionOverview, setSubscriptionOverview] = React.useState<SubscriptionOverview | null>(null);
  const [partnerOrders, setPartnerOrders] = React.useState<AdminPartnerOrder[]>([]);
  const [quotePriceDrafts, setQuotePriceDrafts] = React.useState<Record<number, string>>({});
  const [quoteCommentDrafts, setQuoteCommentDrafts] = React.useState<Record<number, string>>({});
  const [quoteBusyId, setQuoteBusyId] = React.useState<number | null>(null);
  // LOT "RDV plus rapides" : id du RDV en attente de confirmation du tarif
  // (recap du montant avant de valider). Retirable : supprimer
  // cet etat + le bloc recap dans la section "Tarif a valider".
  const [pendingPriceConfirm, setPendingPriceConfirm] = React.useState<number | null>(null);
  const [companySettings, setCompanySettings] = React.useState<Record<string, string>>({
    name: "",
    legalForm: "",
    address: "",
    city: "",
    siret: "",
    vatNote: "",
    email: "",
    phone: "",
  });
  const [companySaving, setCompanySaving] = React.useState(false);
  const [recapSending, setRecapSending] = React.useState(false);
  const [statsYear, setStatsYear] = React.useState(() => new Date().getFullYear());
  const [statsMonth, setStatsMonth] = React.useState(() => new Date().getMonth());
  const [statsData, setStatsData] = React.useState<AdminStats | null>(null);
  const [landingStatsData, setLandingStatsData] = React.useState<LandingStats | null>(null);
  const [analytics, setAnalytics] = React.useState<AdminAnalytics | null>(null);
  const [broadcast, setBroadcast] = React.useState({
    segment: "bbx",
    subject: "",
    title: "",
    body: "",
    buttonLabel: "",
    buttonUrl: "",
  });
  const [broadcastSending, setBroadcastSending] = React.useState(false);

  const [deepLink, setDeepLink] = React.useState<{
    appointmentId: number | null;
    date: string | null;
  }>({ appointmentId: null, date: null });

  const [isNavigatingSelection, startSelectingClient] = React.useTransition();
  const hasInitializedClientSelection = React.useRef(false);

  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    const clientIdParam = params.get("clientId");
    const dateParam = params.get("date");
    const appointmentIdParam = params.get("appointmentId");

    if (clientIdParam) {
      const numericId = Number(clientIdParam);
      if (!Number.isNaN(numericId)) {
        setSelectedClientId(numericId);
      }
    }

    setDeepLink({
      appointmentId: appointmentIdParam ? Number(appointmentIdParam) || null : null,
      date: dateParam || null,
    });
  }, [location.search]);

  React.useEffect(() => {
    let active = true;

    async function loadClients() {
      try {
        if (isFirstLoad.current) setClientsLoading(true);
        setClientsError(null);

        const response = await fetch(`/api/admin/clients?filter=${clientTypeFilter}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const json = (await response.json()) as ListClientsResponse;
        if (!json.ok) throw new Error("invalid_payload");
        if (!active) return;

        setClients(json.clients ?? []);

        // Only choose a default on initial load. A deliberate return to the
        // list must survive selection changes, filters and background refresh.
        if (!hasInitializedClientSelection.current) {
          hasInitializedClientSelection.current = true;
          setSelectedClientId((current) => current ?? json.clients?.[0]?.id ?? null);
        }
      } catch (error) {
        if (active) {
          setClientsError("Impossible de charger la liste client.");
        }
      } finally {
        if (active) {
          setClientsLoading(false);
          isFirstLoad.current = false;
        }
      }
    }

    void loadClients();

    return () => {
      active = false;
    };
  }, [clientTypeFilter, refreshToken]);

  React.useEffect(() => {
    let active = true;

    async function loadAppointments() {
      try {
        if (isFirstLoad.current) setGlobalAppointmentsLoading(true);

        const response = await fetch("/api/admin/appointments?limit=2000");
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const json = (await response.json()) as ListAppointmentsResponse;
        if (!json.ok) throw new Error("invalid_payload");
        if (!active) return;

        setGlobalAppointments(json.appointments ?? []);
      } catch (error) {
        if (active) {
          setGlobalAppointments([]);
        }
      } finally {
        if (active) {
          setGlobalAppointmentsLoading(false);
        }
      }
    }

    void loadAppointments();

    return () => {
      active = false;
    };
  }, [refreshToken]);

  React.useEffect(() => {
    if (!selectedClientId) return;

    let active = true;

    async function loadClientDetail() {
      try {
        setClientLoading(true);

        const response = await fetch(`/api/admin/clients/${selectedClientId}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const json = (await response.json()) as ClientDetailResponse;
        if (!json.ok) throw new Error("invalid_payload");
        if (!active) return;

        setSelectedClient(json);
        setNoteDrafts((current) => {
          const next = { ...current };
          json.appointments.forEach((appointment) => {
            if (next[appointment.id] === undefined) {
              next[appointment.id] = appointment.adminNote ?? "";
            }
          });
          return next;
        });
        setCleanlinessDrafts((current) => {
          const next = { ...current };
          json.appointments.forEach((appointment) => {
            if (next[appointment.id] === undefined) {
              next[appointment.id] = normalizeCleanlinessRating(appointment.cleanlinessRating);
            }
          });
          return next;
        });
      } catch (error) {
        if (active) {
          setSelectedClient(null);
        }
      } finally {
        if (active) {
          setClientLoading(false);
        }
      }
    }

    void loadClientDetail();

    return () => {
      active = false;
    };
  }, [refreshToken, selectedClientId]);

  React.useEffect(() => {
    if (!selectedClientId) return;
    const params = new URLSearchParams(window.location.search);
    params.set("clientId", String(selectedClientId));
    window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
  }, [selectedClientId]);

  const selectedAppointment = React.useMemo(() => {
    if (!selectedAppointmentId) return null;

    const fromSelectedClient =
      selectedClient?.appointments.find(
        (appointment) => appointment.id === selectedAppointmentId,
      ) ?? null;
    if (fromSelectedClient) return fromSelectedClient;

    return (
      globalAppointments.find((appointment) => appointment.id === selectedAppointmentId) ??
      null
    );
  }, [globalAppointments, selectedAppointmentId, selectedClient]);

  // Le rendez-vous selectionne appartient-il a l'onglet courant (agenda/livraison)?
  const selectedOnBoard =
    !!selectedAppointment &&
    (boardTab === "agenda"
      ? selectedAppointment.status === "requested"
      : selectedAppointment.status === "confirmed" || selectedAppointment.status === "done");

  const clientRequestPhotos = React.useMemo(
    () => currentPhotos.filter((photo) => !photo.isPublic),
    [currentPhotos],
  );

  const publicAppointmentPhotos = React.useMemo(
    () => currentPhotos.filter((photo) => photo.isPublic),
    [currentPhotos],
  );

  function syncManagedClient(updatedClient: AdminClient) {
    setClients((current) =>
      current.map((client) => (client.id === updatedClient.id ? updatedClient : client)),
    );
    setSelectedClient((current) =>
      current
        ? {
            ...current,
            client: updatedClient,
          }
        : current,
    );
  }

  const adminSectionHrefs = React.useMemo(() => {
    const clientQuery = selectedClientId ? `?clientId=${selectedClientId}` : "";
    const appointmentQuery = selectedAppointment
      ? `?clientId=${selectedAppointment.clientId}&appointmentId=${selectedAppointment.id}`
      : clientQuery;

    return {
      home: "/admin",
      appointments: `/admin/appointments${appointmentQuery}`,
      delivery: `/admin/delivery${appointmentQuery}`,
      devis: "/admin/devis",
      subscriptions: "/admin/abonnements",
      sales: "/admin/preparation-vente",
      archives: "/admin/archives",
      clients: `/admin/clients${clientQuery}`,
      stats: "/admin/stats",
      events: "/admin/events",
      comms: "/admin/comms",
      settings: "/admin/settings",
    };
  }, [selectedAppointment, selectedClientId]);

  async function archiveQuote(id: number) {
    setQuoteBusyId(id);
    try {
      const response = await fetch(`/api/admin/quotes/${id}/archive`, { method: "POST" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) {
        showToast("Impossible d'archiver le devis.");
        return;
      }
      setQuotes((prev) =>
        prev.map((quote) => (quote.id === id ? { ...quote, status: "archived" } : quote)),
      );
      showToast("Devis archivé.");
      setRefreshToken((value) => value + 1);
    } catch (_error) {
      showToast("Erreur réseau lors de l'archivage.");
    } finally {
      setQuoteBusyId(null);
    }
  }

  async function unarchiveQuote(id: number) {
    setQuoteBusyId(id);
    try {
      const response = await fetch(`/api/admin/quotes/${id}/unarchive`, { method: "POST" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) {
        showToast("Impossible de désarchiver le devis.");
        return;
      }
      setQuotes((prev) =>
        prev.map((quote) =>
          quote.id === id
            ? { ...quote, status: quote.paymentStatus === "paid" ? "paid" : quote.estimatedPriceCents ? "answered" : "pending" }
            : quote,
        ),
      );
      showToast("Devis restauré.");
      setRefreshToken((value) => value + 1);
    } catch (_error) {
      showToast("Erreur réseau lors du désarchivage.");
    } finally {
      setQuoteBusyId(null);
    }
  }

  async function deleteQuote(id: number) {
    if (!window.confirm("Supprimer définitivement ce devis ? Cette action est irréversible.")) {
      return;
    }
    setQuoteBusyId(id);
    try {
      const response = await fetch(`/api/admin/quotes/${id}`, { method: "DELETE" });
      const json = await response.json().catch(() => ({}));
      if (response.status === 401 || json.error === "unauthorized") {
        showToast("Session expirée. Veuillez vous reconnecter.");
        window.location.href = "/login?next=/admin/archives";
        return;
      }
      if (!response.ok || !json.ok) {
        showToast("Impossible de supprimer ce devis.");
        return;
      }
      setQuotes((prev) => prev.filter((quote) => quote.id !== id));
      showToast("Devis supprimé définitivement.");
      setRefreshToken((value) => value + 1);
    } catch (_error) {
      showToast("Erreur réseau lors de la suppression.");
    } finally {
      setQuoteBusyId(null);
    }
  }

  React.useEffect(() => {
    if (!selectedClient?.appointments?.length) return;
    if (!deepLink.appointmentId && !deepLink.date) return;

    const match =
      selectedClient.appointments.find((appointment) => {
        if (deepLink.appointmentId && appointment.id === deepLink.appointmentId) {
          return true;
        }
        if (deepLink.date && appointment.date === deepLink.date) {
          return true;
        }
        return false;
      }) ?? null;

    if (!match) return;

    setSelectedAppointmentId(match.id);
    setHighlightAppointmentId(match.id);
  }, [deepLink, selectedClient]);

  React.useEffect(() => {
    if (!selectedAppointment?.id) {
      setCurrentPhotos([]);
      return;
    }

    void loadAppointmentPhotosAdmin(selectedAppointment.id);
    clearStagedPhotos();
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [selectedAppointment?.id, selectedAppointment?.updatedAt]);

  React.useEffect(() => {
    if (!highlightAppointmentId) return undefined;
    const timeout = window.setTimeout(() => setHighlightAppointmentId(null), 2400);
    return () => window.clearTimeout(timeout);
  }, [highlightAppointmentId]);

  React.useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  // Silent periodic auto-refresh — does not trigger loading skeletons after first load.
  // Also refreshes immediately when the tab regains focus, so a change made on
  // another device (client cancellation, etc.) shows up right away.
  React.useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        setRefreshToken((v) => v + 1);
      }
    };
    const interval = window.setInterval(refresh, 25000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  // Si l'admin a deja autorise les notifications, on re-synchronise silencieusement
  // l'abonnement push cote serveur (l'endpoint local peut avoir ete regenere, ou la
  // ligne cote serveur supprimee apres un envoi en echec). On revalide aussi a chaque
  // retour au premier plan, pas seulement au montage : sur mobile l'app reste souvent
  // "ouverte" en arriere-plan pendant des jours sans jamais se recharger.
  React.useEffect(() => {
    const resync = () => {
      if (document.visibilityState !== "visible") return;
      if (adminPushPermission() === "granted") {
        void enableAdminPush().then((result) => {
          setPushPermission(adminPushPermission());
          if (!result.ok) setPushServerSubscribed(false);
        });
      }
      void checkAdminPushServerStatus().then((subscribed) => {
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
  }, []);

  function showToast(message: string) {
    setToast(message);
  }

  const loadEvents = React.useCallback(async () => {
    try {
      const response = await fetch("/api/admin/events");
      const json = await response.json();
      if (response.ok && json.ok) setEvents(json.events as AdminEvent[]);
    } catch (_error) {
      // silencieux
    }
  }, []);

  async function saveDrawNames(eventId: number) {
    const current = events.find((e) => e.id === eventId);
    const text = drawNamesDraft[eventId] ?? (current?.drawNames || []).join("\n");
    try {
      const response = await fetch(`/api/admin/events/${eventId}/draw-names`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const json = await response.json();
      if (response.ok && json.ok) {
        await loadEvents();
        showToast("Liste de tirage enregistrée.");
      }
    } catch (_error) {
      showToast("Erreur lors de l'enregistrement.");
    }
  }

  React.useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/admin/events");
        const json = await response.json();
        if (active && response.ok && json.ok) {
          setEvents(json.events as AdminEvent[]);
        }
      } catch (_error) {
        // silencieux
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshToken]);

  React.useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/admin/settings/company");
        const json = await response.json();
        if (active && response.ok && json.ok && json.company) {
          setCompanySettings((prev) => ({ ...prev, ...json.company }));
        }
      } catch (_error) {
        // silencieux
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch(`/api/admin/stats?year=${statsYear}&month=${statsMonth}`);
        const json = await response.json();
        if (active && response.ok && json.ok) {
          setStatsData(json.stats as AdminStats);
          if (json.landingStats) setLandingStatsData(json.landingStats as LandingStats);
        }
      } catch (_error) {
        // silencieux
      }
    })();
    return () => {
      active = false;
    };
  }, [statsYear, statsMonth, refreshToken]);

  React.useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/admin/analytics");
        const json = await response.json();
        if (active && response.ok && json.ok) setAnalytics(json.analytics as AdminAnalytics);
      } catch (_error) {
        // silencieux
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshToken]);

  function shiftStatsMonth(delta: number) {
    setStatsData(null);
    setStatsMonth((prev) => {
      const total = statsYear * 12 + prev + delta;
      const nextYear = Math.floor(total / 12);
      const nextMonth = ((total % 12) + 12) % 12;
      setStatsYear(nextYear);
      return nextMonth;
    });
  }

  const BROADCAST_SEGMENTS: Array<{ value: string; label: string }> = [
    { value: "all", label: "Tous les clients" },
    { value: "bbx", label: "Particuliers" },
    { value: "founders", label: "Abonnés et fondateurs" },
    { value: "pro", label: "Pro" },
    { value: "recent", label: "Actifs récents (90j)" },
  ];

  async function sendBroadcast() {
    if (!broadcast.body.trim() && !broadcast.title.trim()) {
      showToast("Ajoute un titre ou un message.");
      return;
    }
    const segLabel =
      BROADCAST_SEGMENTS.find((s) => s.value === broadcast.segment)?.label || broadcast.segment;
    if (!window.confirm(`Envoyer cet e-mail au segment « ${segLabel} » ?`)) return;
    setBroadcastSending(true);
    try {
      const response = await fetch("/api/admin/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(broadcast),
      });
      const json = await response.json().catch(() => ({}));
      if (response.ok && json.ok) {
        showToast(`E-mail envoyé à ${json.sent}/${json.total} client(s).`);
        setBroadcast((prev) => ({ ...prev, subject: "", title: "", body: "", buttonLabel: "", buttonUrl: "" }));
      } else {
        showToast("Échec de l'envoi groupé.");
      }
    } catch (_error) {
      showToast("Erreur réseau.");
    } finally {
      setBroadcastSending(false);
    }
  }

  async function sendYearRecap() {
    if (
      !window.confirm(
        "Envoyer le récap annuel par e-mail à tous les particuliers ayant au moins une prestation cette année ?",
      )
    ) {
      return;
    }
    setRecapSending(true);
    try {
      const response = await fetch("/api/admin/recap/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await response.json().catch(() => ({}));
      if (response.ok && json.ok) {
        showToast(`Récap annuel envoyé à ${json.sent}/${json.eligible} client(s).`);
      } else {
        showToast("Échec de l'envoi du récap.");
      }
    } catch (_error) {
      showToast("Erreur réseau.");
    } finally {
      setRecapSending(false);
    }
  }

  async function saveCompanySettings() {
    setCompanySaving(true);
    try {
      const response = await fetch("/api/admin/settings/company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(companySettings),
      });
      const json = await response.json().catch(() => ({}));
      if (response.ok && json.ok) {
        if (json.company) setCompanySettings((prev) => ({ ...prev, ...json.company }));
        showToast("Infos société enregistrées.");
      } else {
        showToast("Échec de l'enregistrement.");
      }
    } catch (_error) {
      showToast("Erreur réseau.");
    } finally {
      setCompanySaving(false);
    }
  }

  React.useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch(`/api/admin/goodies?status=${goodieFilter}`);
        const json = await response.json();
        if (active && response.ok && json.ok) {
          setGoodies(json.goodies as AdminGoodie[]);
          setGoodiePending(json.pendingCount ?? 0);
        }
      } catch (_error) {
        // silencieux
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshToken, goodieFilter]);

  // Devis : chargement de la liste.
  React.useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/admin/quotes");
        const json = await response.json();
        if (active && response.ok && json.ok) {
          setQuotes(json.quotes as AdminQuote[]);
        }
      } catch (_error) {
        // silencieux
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshToken]);

  React.useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/admin/partner-orders");
        const json = await response.json();
        if (active && response.ok && json.ok) {
          setPartnerOrders(json.orders as AdminPartnerOrder[]);
        }
      } catch (_error) {
        // Le suivi reste disponible au prochain rafraîchissement.
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshToken]);

  async function answerQuote(quote: AdminQuote) {
    const euros = Number((quotePriceDrafts[quote.id] || "").replace(",", "."));
    const estimatedPriceCents = Number.isFinite(euros) ? Math.round(euros * 100) : 0;
    if (estimatedPriceCents <= 0) {
      showToast("Indiquez un prix en euros.");
      return;
    }
    setQuoteBusyId(quote.id);
    try {
      const response = await fetch(`/api/admin/quotes/${quote.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estimatedPriceCents,
          adminComment: (quoteCommentDrafts[quote.id] || "").trim() || null,
        }),
      });
      const json = await response.json();
      if (!response.ok || !json.ok) {
        if (json?.error === "payment_started") {
          showToast("Le paiement est déjà lancé : ce prix ne peut plus être modifié.");
        } else if (json?.error === "quote_locked") {
          showToast("Ce devis est verrouillé car il est déjà payé, refusé ou archivé.");
        } else {
          showToast("Impossible d'envoyer le devis.");
        }
        return;
      }
      showToast("Devis envoyé au client.");
      setRefreshToken((value) => value + 1);
    } catch (_error) {
      showToast("Erreur réseau.");
    } finally {
      setQuoteBusyId(null);
    }
  }


  async function honorGoodie(id: number, honored: boolean) {
    try {
      await fetch(`/api/admin/goodies/${id}/honor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ honored }),
      });
      setRefreshToken((value) => value + 1);
    } catch (_error) {
      showToast("Erreur réseau.");
    }
  }

  function openCreateEvent() {
    setEventDraft(emptyEventDraft());
  }

  function openEditEvent(event: AdminEvent) {
    setEventDraft({
      id: event.id,
      title: event.title,
      description: event.description ?? "",
      audience: event.audience,
      startsAt: unixToDateInputValue(event.startsAt),
      endsAt: unixToDateInputValue(event.endsAt),
      conditionsText: event.conditionsText ?? "",
      conditionsLink: event.conditionsLink ?? "",
      prizeKind: event.prizeKind,
      prizeText: event.prizeText ?? "",
      prizeInappType: event.prizeInappType === "founder_month" ? "founder_month" : "bc",
      prizeInappAmount: String(event.prizeInappAmount ?? 1),
      isActive: event.isActive,
      consolationEnabled: event.consolationEnabled,
    });
  }

  function dateInputToUnix(value: string) {
    if (!value) return null;
    const ms = new Date(`${value}T00:00:00`).getTime();
    return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
  }

  async function saveEvent() {
    if (!eventDraft) return;
    setEventBusy(true);
    try {
      const payload = {
        title: eventDraft.title,
        description: eventDraft.description,
        audience: eventDraft.audience,
        startsAt: dateInputToUnix(eventDraft.startsAt),
        endsAt: dateInputToUnix(eventDraft.endsAt),
        conditionsText: eventDraft.conditionsText,
        conditionsLink: eventDraft.conditionsLink,
        prizeKind: eventDraft.prizeKind,
        prizeText: eventDraft.prizeText,
        prizeInappType: eventDraft.prizeInappType,
        prizeInappAmount: Number(eventDraft.prizeInappAmount || 0),
        isActive: eventDraft.isActive,
        consolationEnabled: eventDraft.consolationEnabled,
      };
      const url = eventDraft.id ? `/api/admin/events/${eventDraft.id}` : "/api/admin/events";
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok || !json.ok) {
        showToast("Impossible d'enregistrer l'événement.");
        return;
      }
      showToast("Événement enregistré.");
      setEventDraft(null);
      setRefreshToken((value) => value + 1);
    } catch (_error) {
      showToast("Erreur réseau pendant l'enregistrement.");
    } finally {
      setEventBusy(false);
    }
  }

  async function eventAction(id: number, path: string, body?: unknown) {
    setEventBusy(true);
    try {
      const response = await fetch(`/api/admin/events/${id}${path}`, {
        method: path === "" ? "POST" : "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || json.ok === false) {
        showToast(json.error === "no_participants" ? "Aucun participant a tirer." : "Action impossible.");
        return;
      }
      if (json.winnerName) {
        showToast(`Gagnant tire : ${json.winnerName}`);
      }
      setRefreshToken((value) => value + 1);
    } catch (_error) {
      showToast("Erreur réseau.");
    } finally {
      setEventBusy(false);
    }
  }

  async function deleteEvent(id: number) {
    setEventBusy(true);
    try {
      await fetch(`/api/admin/events/${id}`, { method: "DELETE" });
      showToast("Événement supprimé.");
      setRefreshToken((value) => value + 1);
    } catch (_error) {
      showToast("Erreur réseau.");
    } finally {
      setEventBusy(false);
    }
  }

  // Ouvre/ferme et (re)charge la liste des participants d'un evenement.
  async function toggleEventParticipants(id: number) {
    if (openParticipantsEventId === id) {
      setOpenParticipantsEventId(null);
      return;
    }
    setOpenParticipantsEventId(id);
    setParticipantsBusy(true);
    try {
      const response = await fetch(`/api/admin/events/${id}/participants`);
      const json = await response.json().catch(() => ({}));
      if (response.ok && json.ok) {
        setParticipantsByEvent((prev) => ({
          ...prev,
          [id]: json.participants as AdminEventParticipant[],
        }));
      } else {
        showToast("Impossible de charger les participants.");
      }
    } catch (_error) {
      showToast("Erreur réseau.");
    } finally {
      setParticipantsBusy(false);
    }
  }

  async function handleEnablePush() {
    if (!adminPushSupported()) {
      showToast("Notifications non supportées sur cet appareil/navigateur.");
      return;
    }
    setPushBusy(true);
    try {
      const result = await enableAdminPush();
      setPushPermission(adminPushPermission());
      if (result.ok) {
        setPushServerSubscribed(true);
        showToast("Notifications activées sur cet appareil.");
      } else if (result.reason === "denied") {
        showToast("Notifications refusées. Autorisez-les dans les réglages du navigateur.");
      } else if (result.reason === "not_configured") {
        showToast("Notifications pas encore configurées côté serveur.");
      } else if (result.reason === "unsupported") {
        showToast("Notifications non supportées sur cet appareil.");
      } else {
        showToast("Impossible d'activer les notifications.");
      }
    } finally {
      setPushBusy(false);
    }
  }

  async function handleTestPush() {
    setPushTestBusy(true);
    try {
      const response = await fetch("/api/admin/push/test", { method: "POST" });
      const json = await response.json().catch(() => ({}));
      if (response.ok && json.ok && json.sent > 0) {
        showToast("Notification test envoyée — vérifie ton téléphone.");
      } else if (response.ok && json.ok) {
        showToast("Aucun appareil abonné n'a pu être atteint.");
      } else {
        showToast("Impossible d'envoyer la notification test.");
      }
    } catch {
      showToast("Erreur réseau.");
    } finally {
      setPushTestBusy(false);
    }
  }

  function openLightbox(images: LightboxImage[], url: string) {
    setLightboxImages(images);
    setLightboxUrl(url);
  }

  async function copyClientCardLink(client: AdminClient) {
    if ((client.clientType !== "bbx" && client.clientType !== "pro") || !client.slug) {
      showToast("Aucun lien de carte disponible pour ce client.");
      return;
    }

    const cardUrl = `${window.location.origin}/card/${client.slug}`;

    try {
      await navigator.clipboard.writeText(cardUrl);
      showToast("Lien de la carte client copie.");
    } catch (error) {
      showToast("Impossible de copier le lien client.");
    }
  }

  function applyAppointmentUpdate(updated: AdminAppointment) {
    setGlobalAppointments((current) =>
      current.map((appointment) =>
        appointment.id === updated.id ? updated : appointment,
      ),
    );

    setSelectedClient((current) => {
      if (!current) return current;
      return {
        ...current,
        appointments: current.appointments.map((appointment) =>
          appointment.id === updated.id ? updated : appointment,
        ),
      };
    });

    setCleanlinessDrafts((current) => ({
      ...current,
      [updated.id]: normalizeCleanlinessRating(updated.cleanlinessRating),
    }));
  }

  function focusAppointment(appointment: AdminAppointment) {
    setSelectedAppointmentId(appointment.id);
    setHighlightAppointmentId(appointment.id);
    startSelectingClient(() => setSelectedClientId(appointment.clientId));

    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      window.setTimeout(() => {
        appointmentWorkspaceRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 80);
    }
  }

  function focusArchivedDelivery(appointment: AdminAppointment) {
    setSelectedAppointmentId(appointment.id);
    startSelectingClient(() => setSelectedClientId(appointment.clientId));
  }

  function focusClient(client: AdminClient) {
    const firstClientAppointment =
      sortAppointments(
        globalAppointments.filter((appointment) => appointment.clientId === client.id),
        "asc",
      )[0] ?? null;

    setSelectedAppointmentId(firstClientAppointment?.id ?? null);
    startSelectingClient(() => setSelectedClientId(client.id));
  }

  async function loadAppointmentPhotosAdmin(appointmentId: number) {
    setPhotosLoading(true);

    try {
      const response = await fetch(`/api/admin/appointments/${appointmentId}/photos`);
      const json = (await response.json()) as AdminAppointmentPhotosResponse;

      if (!response.ok || !json.ok) {
        setCurrentPhotos([]);
        return;
      }

      setCurrentPhotos(json.photos ?? []);
    } catch (error) {
      setCurrentPhotos([]);
    } finally {
      setPhotosLoading(false);
    }
  }

  async function changeStatus(appointmentId: number, status: AppointmentStatus) {
    setBusyAction(true);

    // Passage en "Effectue": on enregistre d'abord le compte-rendu + les photos
    // en attente (pas de bouton de sauvegarde separe), puis on applique le statut.
    if (status === "done") {
      await commitAppointmentWorkspace(appointmentId);
    }

    const previousGlobal = globalAppointments;
    const previousSelectedClient = selectedClient;

    setGlobalAppointments((current) =>
      current.map((appointment) =>
        appointment.id === appointmentId ? { ...appointment, status } : appointment,
      ),
    );

    setSelectedClient((current) => {
      if (!current) return current;
      return {
        ...current,
        appointments: current.appointments.map((appointment) =>
          appointment.id === appointmentId ? { ...appointment, status } : appointment,
        ),
      };
    });

    try {
      const response = await fetch(`/api/admin/appointments/${appointmentId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          customPriceCents: (() => {
            const raw = customPriceDrafts[appointmentId]?.replace(",", ".");
            const euros = raw ? Number(raw) : Number.NaN;
            return Number.isFinite(euros) && euros > 0 ? Math.round(euros * 100) : undefined;
          })(),
          adminCleanlinessEstimate: cleanlinessDrafts[appointmentId] === "dirty"
            ? "dirty"
            : cleanlinessDrafts[appointmentId] === "correct"
              ? "correct"
              : "clean",
          priceComment: priceCommentDrafts[appointmentId]?.trim()
            ? priceCommentDrafts[appointmentId].trim()
            : undefined,
        }),
      });

      const json = await response.json();
      if (!response.ok || !json.ok || !json.appointment) {
        setGlobalAppointments(previousGlobal);
        setSelectedClient(previousSelectedClient);
        showToast("Impossible de mettre à jour ce rendez-vous.");
        setRefreshToken((value) => value + 1);
        return;
      }

      const updated = json.appointment as AdminAppointment;
      applyAppointmentUpdate(updated);

      if (updated.priceStatus === "waiting_payment") {
        showToast("Tarif enregistré. Le client peut maintenant finaliser et payer.");
      } else if (updated.priceStatus === "waiting_client_approval") {
        showToast("Tarif envoyé au client pour validation.");
      } else {
        showToast("Statut mis à jour.");
      }
      setRefreshToken((value) => value + 1);
    } catch (error) {
      setGlobalAppointments(previousGlobal);
      setSelectedClient(previousSelectedClient);
      showToast("Erreur réseau pendant la mise à jour.");
      setRefreshToken((value) => value + 1);
    } finally {
      setBusyAction(false);
    }
  }

  async function requestClientPhotos(appointmentId: number) {
    setBusyAction(true);
    try {
      const response = await fetch(`/api/admin/appointments/${appointmentId}/request-photos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: photoRequestDrafts[appointmentId] || "Merci d'ajouter quelques photos du véhicule.",
        }),
      });
      const json = await response.json();
      if (!response.ok || !json.ok || !json.appointment) {
        showToast("Impossible de demander les photos.");
        return;
      }

      applyAppointmentUpdate(json.appointment as AdminAppointment);
      showToast("Demande de photos envoyée au client.");
      setRefreshToken((value) => value + 1);
    } catch (error) {
      showToast("Erreur réseau pendant la demande de photos.");
    } finally {
      setBusyAction(false);
    }
  }

  function clearStagedPhotos() {
    setStagedPhotos((current) => {
      current.forEach((entry) => URL.revokeObjectURL(entry.url));
      return [];
    });
  }

  function addStagedPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    const additions = Array.from(files).map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }));
    setStagedPhotos((current) => [...current, ...additions]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function removeStagedPhoto(url: string) {
    setStagedPhotos((current) => {
      const entry = current.find((item) => item.url === url);
      if (entry) URL.revokeObjectURL(entry.url);
      return current.filter((item) => item.url !== url);
    });
  }

  // Enregistre le compte-rendu (note) + televerse les photos en attente.
  // Appele au passage en "Effectue" (pas de bouton de sauvegarde dedie).
  async function commitAppointmentWorkspace(appointmentId: number) {
    const note = noteDrafts[appointmentId] ?? "";

    try {
      await fetch(`/api/admin/appointments/${appointmentId}/workspace`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNote: note, cleanlinessRating: null }),
      });
    } catch (error) {
      console.error("[admin] save compte-rendu:", error);
    }

    for (const entry of stagedPhotos) {
      try {
        const formData = new FormData();
        formData.append("file", entry.file);
        formData.append("caption", "");
        const response = await fetch(
          `/api/admin/appointments/${appointmentId}/photos/upload`,
          { method: "POST", body: formData },
        );
        const json = (await response.json()) as AdminAppointmentPhotoCreateResponse;
        if (response.ok && json.ok && json.photo) {
          setCurrentPhotos((current) => [...current, json.photo as AdminAppointmentPhoto]);
        }
      } catch (error) {
        console.error("[admin] upload photo:", error);
      }
    }

    clearStagedPhotos();
  }

  // Tag avant/apres d'une photo (toggle: re-cliquer retire le tag).
  async function setPhotoCategory(photoId: number, category: "before" | "after") {
    const appointmentId = selectedAppointment?.id;
    if (!appointmentId) return;
    const current = currentPhotos.find((p) => p.id === photoId)?.category ?? null;
    const next = current === category ? null : category;
    setCurrentPhotos((list) =>
      list.map((p) => (p.id === photoId ? { ...p, category: next } : p)),
    );
    try {
      await fetch(`/api/admin/appointments/${appointmentId}/photos/${photoId}/category`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: next }),
      });
    } catch (_error) {
      showToast("Échec du tag photo.");
    }
  }

  async function updateClientPoints(deltaOverride?: number) {
    const client = selectedClient?.client;
    if (!client) return;

    const delta = Math.trunc(Number(deltaOverride ?? pointsDeltaDraft));
    if (!Number.isFinite(delta) || delta === 0) {
      showToast("Entrez un montant positif ou negatif pour les BC'Coins.");
      return;
    }

    setBusyPoints(true);

    try {
      const response = await fetch(`/api/admin/clients/${client.id}/bc-points`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delta }),
      });

      const json = await response.json();
      if (!response.ok || !json.ok || !json.client) {
        showToast(
          json?.error === "not_enough_points"
            ? "Impossible de retirer plus de BC'Coins que le solde disponible."
            : "La mise à jour des BC'Coins a échoué.",
        );
        return;
      }

      syncManagedClient(json.client as AdminClient);
      showToast(
        delta > 0
          ? `${Math.abs(delta)} BC'Coins ajoutes.`
          : `${Math.abs(delta)} BC'Coins retirés.`,
      );
    } catch (error) {
      showToast("Erreur réseau pendant la mise à jour des BC'Coins.");
    } finally {
      setBusyPoints(false);
    }
  }

  async function exportFullData() {
    setExportingData(true);

    try {
      const response = await fetch("/api/admin/exports", {
        method: "POST",
      });
      const json = await response.json();
      if (!response.ok || !json.ok) {
        showToast("Impossible d'exporter les données.");
        return;
      }

      showToast(
        json.emailSent
          ? "Export complet créé et envoyé à l'admin."
          : "Export créé. Vérifiez la configuration email admin.",
      );
    } catch (error) {
      showToast("Erreur réseau pendant l'export des données.");
    } finally {
      setExportingData(false);
    }
  }

  function openCreateProfile() {
    setProfileMode("new");
    setProfileDraft(defaultProfileDraft());
    setFounderMediaFile(null);
    setProfileModalOpen(true);
  }

  function openEditProfile() {
    const client = selectedClient?.client;
    if (!client) return;

    setProfileMode("edit");
    setProfileDraft(profileDraftFromClient(client));
    setFounderMediaFile(null);
    setProfileModalOpen(true);
  }

  function updateProfileDraft(field: keyof ProfileDraft, value: string) {
    setProfileDraft((current) => (current ? { ...current, [field]: value } : current));
  }

  async function removeClientAccount(client: AdminClient) {
    if (
      !window.confirm(
        `Supprimer définitivement le compte de ${fullClientName(client)} et toutes ses données (RDV, photos, avis...) ? Action irréversible.`,
      )
    ) {
      return;
    }
    try {
      const response = await fetch(`/api/admin/clients/${client.id}`, { method: "DELETE" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || json.ok === false) {
        showToast("Suppression impossible.");
        return;
      }
      setClients((current) => current.filter((entry) => entry.id !== client.id));
      setSelectedClientId(null);
      setSelectedClient(null);
      showToast("Compte supprimé.");
      setRefreshToken((value) => value + 1);
    } catch (_error) {
      showToast("Erreur réseau pendant la suppression.");
    }
  }

  async function submitProfile() {
    if (!profileDraft) return;

    setProfileSubmitting(true);

    try {
      const payload = new FormData();
      payload.append("firstName", profileDraft.firstName);
      payload.append("lastName", profileDraft.lastName);
      payload.append("company", profileDraft.company);
      payload.append("email", profileDraft.email);
      payload.append("phone", profileDraft.phone);
      payload.append("clientType", profileDraft.clientType);
      payload.append("isFounder", String(profileDraft.isFounder));
      payload.append("sendWelcomeEmail", String(profileDraft.sendWelcomeEmail));
      payload.append("addressLine1", profileDraft.addressLine1);
      payload.append("addressLine2", profileDraft.addressLine2);
      payload.append("postalCode", profileDraft.postalCode);
      payload.append("city", profileDraft.city);
      payload.append("vehicleModel", profileDraft.vehicleModel);
      payload.append("vehiclePlate", profileDraft.vehiclePlate);
      payload.append("notes", profileDraft.notes);
      if (founderMediaFile) {
        payload.append("founderImage", founderMediaFile);
      }

      const creating = profileMode === "new";
      const url = creating
        ? "/api/admin/clients"
        : `/api/admin/clients/${selectedClient?.client.id}/profile`;

      const response = await fetch(url, {
        method: "POST",
        body: payload,
      });

      const json = await response.json();
      if (!response.ok || !json.ok || !json.client) {
        showToast(json.error === "client_has_subscription"
          ? "Ce client a un abonnement en cours : terminez-le avant de changer le type de compte."
          : "Impossible d'enregistrer la fiche client.");
        return;
      }

      const updated = json.client as AdminClient;

      if (creating) {
        setClients((current) => [updated, ...current]);
        setSelectedClientId(updated.id);
        showToast("Nouveau client créé.");
      } else {
        setClients((current) =>
          current.map((entry) => (entry.id === updated.id ? updated : entry)),
        );
        setSelectedClient((current) =>
          current ? { ...current, client: updated } : current,
        );
        showToast("Profil client enregistré.");
      }

      setProfileModalOpen(false);
      setProfileDraft(null);
      setFounderMediaFile(null);
      setRefreshToken((value) => value + 1);
    } catch (error) {
      showToast("Erreur réseau pendant l'enregistrement du profil.");
    } finally {
      setProfileSubmitting(false);
    }
  }

  const sortedGlobalAsc = React.useMemo(
    () => sortAppointments(globalAppointments, "asc"),
    [globalAppointments],
  );
  const sortedGlobalDesc = React.useMemo(
    () => sortAppointments(globalAppointments, "desc"),
    [globalAppointments],
  );

  const pendingRequests = React.useMemo(
    () =>
      sortedGlobalAsc.filter((appointment) => appointment.status === "requested"),
    [sortedGlobalAsc],
  );

  const boardAppointments = React.useMemo(
    () =>
      sortedGlobalDesc.filter((appointment) => {
        if (boardTab === "agenda") {
          return appointment.status === "requested";
        }
        // Une livraison effectuee quitte immediatement la liste active et se
        // retrouve dans Archives > Livraisons.
        return appointment.status === "confirmed";
      }),
    [boardTab, sortedGlobalDesc],
  );

  const archivedDeliveries = React.useMemo(
    () => sortedGlobalDesc.filter((appointment) => appointment.status === "done"),
    [sortedGlobalDesc],
  );

  const upcomingAppointments = React.useMemo(
    () =>
      sortedGlobalAsc.filter((appointment) => {
        if (appointment.status === "cancelled" || appointment.status === "done") {
          return false;
        }
        return appointmentDateTime(appointment).getTime() >= Date.now();
      }),
    [sortedGlobalAsc],
  );

  // RDV confirmes restant a effectuer (badge "Livraison").
  const deliveryPendingCount = React.useMemo(
    () => sortedGlobalAsc.filter((appointment) => appointment.status === "confirmed").length,
    [sortedGlobalAsc],
  );

  function adminCalendarEvent(appt: AdminAppointment): CalendarEvent {
    return {
      title: `Bryan Cars - ${appt.clientName || "Client"}`,
      date: appt.date,
      time: appt.time,
      slot: appointmentSlot(appt),
      location: appt.location === "domicile" ? "A domicile" : "Atelier Bryan Cars",
      details: `Detailing ${appt.vehicleModel || ""}`.trim(),
    };
  }

  // Compteurs de notification par onglet de navigation admin.
  const quotesPendingCount = quotes.filter((quote) => quote.status === "pending").length;
  const partnerOrdersPendingCount = partnerOrders.filter((order) => order.status === "pending").length;
  React.useEffect(() => {
    fetch("/api/admin/subscriptions")
      .then((response) => response.json())
      .then((json) => { if (json.ok) setSubscriptionOverview(json as SubscriptionOverview); })
      .catch(() => undefined);
  }, [refreshToken]);
  const subscriptionsToHandle = subscriptionOverview
    ? subscriptionOverview.summary.pastDue + subscriptionOverview.summary.toReview +
      subscriptionOverview.subscriptions.filter((item) => item.refundDueCents > 0).length
    : 0;
  const adminNavBadges: Record<string, number> = {
    appointments: pendingRequests.length,
    delivery: deliveryPendingCount,
    devis: quotesPendingCount,
    subscriptions: subscriptionsToHandle,
    sales: partnerOrdersPendingCount,
    clients: 0,
    events: goodiePending,
  };

  const filteredClients = React.useMemo(() => {
    const query = deferredClientQuery.trim().toLowerCase();
    if (!query) return clients;

    return clients.filter((client) => {
      const haystack = [
        client.fullName,
        client.firstName,
        client.lastName,
        client.vehicleModel,
        client.vehiclePlate,
        client.slug,
        client.cardCode,
        client.city,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [clients, deferredClientQuery]);

  const selectedClientData = selectedClient?.client ?? null;

  const filteredAgendaAppointments = React.useMemo(() => {
    const query = deferredAppointmentQuery.trim().toLowerCase();

    return boardAppointments.filter((appointment) => {
      if (!query) return true;
      return appointmentSearchText(appointment).includes(query);
    });
  }, [boardAppointments, deferredAppointmentQuery]);

  const agendaSections = React.useMemo(
    () => groupAppointmentsByDate(filteredAgendaAppointments),
    [filteredAgendaAppointments],
  );

  const activeClientContext =
    (selectedAppointment &&
      (selectedClientData?.id === selectedAppointment.clientId
        ? selectedClientData
        : clients.find((client) => client.id === selectedAppointment.clientId) ?? null)) ||
    selectedClientData;

  const contextualClientAppointments = React.useMemo(() => {
    if (!activeClientContext) return [];

    if (selectedClient?.client.id === activeClientContext.id) {
      return sortAppointments(selectedClient.appointments ?? [], "desc");
    }

    return sortAppointments(
      globalAppointments.filter(
        (appointment) => appointment.clientId === activeClientContext.id,
      ),
      "desc",
    );
  }, [activeClientContext, globalAppointments, selectedClient]);
  const selectedClientAppointments = React.useMemo(
    () => sortAppointments(selectedClient?.appointments ?? [], "desc"),
    [selectedClient],
  );

  const founderClientsCount = clients.filter((client) => client.isFounder).length;
  const proClientsCount = clients.filter((client) => client.clientType === "pro").length;
  const doneThisMonth = globalAppointments.filter(
    (appointment) =>
      appointment.status === "done" &&
      appointment.date.startsWith(new Date().toISOString().slice(0, 7)),
  ).length;
  const firstPendingRequest = pendingRequests[0] ?? null;
  const firstUpcomingAppointment =
    upcomingAppointments.find((appointment) => appointment.status === "confirmed") ?? null;
  const adminSection: AdminSection = location.pathname.startsWith("/admin/appointments")
    ? "appointments"
    : location.pathname.startsWith("/admin/delivery")
      ? "delivery"
      : location.pathname.startsWith("/admin/devis")
        ? "devis"
        : location.pathname.startsWith("/admin/abonnements")
          ? "subscriptions"
        : location.pathname.startsWith("/admin/preparation-vente")
          ? "sales"
        : location.pathname.startsWith("/admin/archives")
          ? "archives"
          : location.pathname.startsWith("/admin/clients")
            ? "clients"
            : location.pathname.startsWith("/admin/stats")
              ? "stats"
              : location.pathname.startsWith("/admin/events")
                ? "events"
                : location.pathname.startsWith("/admin/comms")
                  ? "comms"
                  : location.pathname.startsWith("/admin/settings")
                    ? "settings"
                    : "home";

  // Changement de section : on repart toujours du haut de la page.
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [adminSection]);

  const selectedAppointmentActions = selectedAppointment
    ? appointmentWorkflowActions(selectedAppointment.status)
    : null;
  const managedClient = selectedClientData;
  const managedVehicles = selectedClient?.vehicles ?? [];
  const managedClientTermsAccepted = !!managedClient?.termsAcceptedAt;
  const sectionTitle =
    adminSection === "appointments"
      ? "Agenda"
      : adminSection === "delivery"
        ? "Livraison"
        : adminSection === "devis"
          ? "Devis"
          : adminSection === "subscriptions"
            ? "Abonnements"
          : adminSection === "sales"
            ? "Préparation vente"
          : adminSection === "archives"
            ? "Archives"
            : adminSection === "clients"
              ? "Clients"
              : adminSection === "stats"
                ? "Statistiques"
                : adminSection === "events"
                  ? "Événements"
                  : adminSection === "comms"
                    ? "Communication"
                    : adminSection === "settings"
                      ? "Réglages"
                      : "Hall principal";
  const sectionSubtitle =
    adminSection === "appointments"
      ? "Demandes en attente: validez le tarif et planifiez."
      : adminSection === "delivery"
        ? "Rendez-vous confirmés: compte-rendu, photos et passage en effectué."
        : adminSection === "devis"
          ? "Demandes de devis : fixez le prix exact avant paiement et planification."
          : adminSection === "subscriptions"
            ? "Débits, soins compris, demandes d'arrêt et réglages des formules."
          : adminSection === "sales"
            ? "Commandes publiques des partenaires : coordonnées, véhicule, photos et paiement."
          : adminSection === "archives"
            ? "Consultez et gérez l'historique des éléments archivés."
            : adminSection === "clients"
              ? "Fiches, profils, BC'Coins et historique client."
              : adminSection === "stats"
                ? "Statistiques par mois et analytics (conversion, rétention, créneaux)."
                : adminSection === "events"
                  ? "Événements, tirages et goodies à remettre."
              : adminSection === "comms"
                ? "E-mails groupés et annonces aux clients."
                : adminSection === "settings"
                  ? "Coordonnées de l'entreprise et notes de version."
                  : "Aperçu rapide — ouvrez une section pour travailler.";

  const [adminMenuOpen, setAdminMenuOpen] = React.useState(false);
  // LOT "Confort mobile" : popover du bouton d'acces rapide flottant (FAB).
  const [fabOpen, setFabOpen] = React.useState(false);
  React.useEffect(() => {
    setAdminMenuOpen(false);
    setFabOpen(false);
  }, [adminSection]);

  // Garde le rendez-vous selectionne coherent avec l'onglet agenda/livraison:
  // un RDV confirme quitte l'agenda, un RDV en attente quitte la livraison.
  React.useEffect(() => {
    if (adminSection !== "appointments" && adminSection !== "delivery") return;
    if (boardAppointments.length === 0) {
      if (selectedAppointmentId !== null) setSelectedAppointmentId(null);
      return;
    }
    if (!boardAppointments.some((appointment) => appointment.id === selectedAppointmentId)) {
      const fallback = pickDefaultAdminAppointment(boardAppointments) ?? boardAppointments[0];
      setSelectedAppointmentId(fallback.id);
      if (selectedClientId == null) {
        setSelectedClientId(fallback.clientId);
      }
    }
  }, [adminSection, boardAppointments, selectedAppointmentId, selectedClientId]);

  function appointmentAdminLink(appointment: AdminAppointment) {
    return `/admin/appointments?clientId=${appointment.clientId}&appointmentId=${appointment.id}`;
  }

  function clientAdminLink(client: AdminClient) {
    return `/admin/clients?clientId=${client.id}`;
  }

  function renderGoodiesPanel() {
    const sourceLabel: Record<string, string> = {
      review_box: "Box avis",
      event_consolation: "Consolation event",
    };
    return (
      <article className="bb-surface p-6">
        <div className="bb-section-head">
          <div>
            <p className="bb-eyebrow">Lots à remettre</p>
            <h2 className="bb-display mt-2 text-2xl font-semibold text-white">Cadeaux gagnés</h2>
          </div>
          {goodiePending > 0 && (
            <span className="bb-pill border-amber-300/25 bg-amber-300/10 text-amber-200">
              {goodiePending} à remettre
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(["pending", "honored"] as const).map((filter) => (
            <button
              className={cn(
                "bb-button-ghost px-4 py-2",
                goodieFilter === filter && "border-accent/40 bg-accent/10 text-white",
              )}
              key={filter}
              onClick={() => setGoodieFilter(filter)}
              type="button"
            >
              {filter === "pending" ? "A remettre" : "Remis"}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-2">
          {goodies.length === 0 ? (
            <p className="text-sm text-white/45">
              {goodieFilter === "pending" ? "Aucun lot à remettre." : "Aucun lot remis."}
            </p>
          ) : (
            goodies.map((goodie) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-white/10 bg-white/[0.03] p-4"
                key={goodie.id}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">
                    {goodie.clientName ?? "Client"} —{" "}
                    <span className="text-accentSoft">{goodie.rewardLabel}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-white/45">
                    {sourceLabel[goodie.source] ?? goodie.source} ·{" "}
                    {formatUnixDateTimeFR(goodie.createdAt)}
                  </p>
                </div>
                {goodie.status === "pending" ? (
                  <button
                    className="bb-button-brand px-4 py-2"
                    onClick={() => {
                      void honorGoodie(goodie.id, true);
                    }}
                    type="button"
                  >
                    Marquer remis
                  </button>
                ) : (
                  <button
                    className="bb-button-ghost px-4 py-2"
                    onClick={() => {
                      void honorGoodie(goodie.id, false);
                    }}
                    type="button"
                  >
                    Annuler
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </article>
    );
  }

  function renderEventsPanel() {
    const audienceLabel: Record<string, string> = {
      global: "Global",
      founder: "Abonnés et fondateurs",
      bbx: "Particuliers",
    };
    return (
      <article className="bb-surface p-6">
        <div className="bb-section-head">
          <div>
            <p className="bb-eyebrow">Événements</p>
            <h2 className="bb-display mt-2 text-2xl font-semibold text-white">Jeux concours</h2>
          </div>
          <button className="bb-button-brand" onClick={openCreateEvent} type="button">
            <Plus className="mr-2 h-4 w-4" />
            Nouvel événement
          </button>
        </div>

        {eventDraft && (
          <div className="mt-5 rounded-[18px] border border-accent/25 bg-accent/[0.05] p-5">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">Titre</span>
                <input
                  className="bb-input"
                  onChange={(e) => setEventDraft((d) => (d ? { ...d, title: e.target.value } : d))}
                  value={eventDraft.title}
                />
              </label>
              <label className="space-y-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">Description</span>
                <textarea
                  className="bb-textarea"
                  onChange={(e) =>
                    setEventDraft((d) => (d ? { ...d, description: e.target.value } : d))
                  }
                  value={eventDraft.description}
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">Audience</span>
                <select
                  className="bb-select"
                  onChange={(e) => setEventDraft((d) => (d ? { ...d, audience: e.target.value } : d))}
                  value={eventDraft.audience}
                >
                  <option value="global">Global (tous)</option>
                  <option value="founder">Abonnés et fondateurs</option>
                  <option value="bbx">Particuliers sans abonnement</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-2">
                  <span className="text-xs uppercase tracking-[0.16em] text-white/40">Début</span>
                  <input
                    className="bb-input"
                    onChange={(e) => setEventDraft((d) => (d ? { ...d, startsAt: e.target.value } : d))}
                    type="date"
                    value={eventDraft.startsAt}
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-xs uppercase tracking-[0.16em] text-white/40">Fin</span>
                  <input
                    className="bb-input"
                    onChange={(e) => setEventDraft((d) => (d ? { ...d, endsAt: e.target.value } : d))}
                    type="date"
                    value={eventDraft.endsAt}
                  />
                </label>
              </div>
              <label className="space-y-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Condition de participation
                </span>
                <input
                  className="bb-input"
                  onChange={(e) =>
                    setEventDraft((d) => (d ? { ...d, conditionsText: e.target.value } : d))
                  }
                  placeholder="Ex: Liker et commenter ce post"
                  value={eventDraft.conditionsText}
                />
              </label>
              <label className="space-y-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">Lien condition</span>
                <input
                  className="bb-input"
                  onChange={(e) =>
                    setEventDraft((d) => (d ? { ...d, conditionsLink: e.target.value } : d))
                  }
                  placeholder="https://..."
                  value={eventDraft.conditionsLink}
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">Type de lot</span>
                <select
                  className="bb-select"
                  onChange={(e) => setEventDraft((d) => (d ? { ...d, prizeKind: e.target.value } : d))}
                  value={eventDraft.prizeKind}
                >
                  <option value="text">Texte libre (honore manuellement)</option>
                  <option value="inapp">In-app automatique</option>
                </select>
              </label>
              {eventDraft.prizeKind === "text" ? (
                <label className="space-y-2">
                  <span className="text-xs uppercase tracking-[0.16em] text-white/40">Lot</span>
                  <input
                    className="bb-input"
                    onChange={(e) =>
                      setEventDraft((d) => (d ? { ...d, prizeText: e.target.value } : d))
                    }
                    placeholder="Ex: 1 detailing complet"
                    value={eventDraft.prizeText}
                  />
                </label>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-2">
                    <span className="text-xs uppercase tracking-[0.16em] text-white/40">Récompense</span>
                    <select
                      className="bb-select"
                      onChange={(e) =>
                        setEventDraft((d) => (d ? { ...d, prizeInappType: e.target.value } : d))
                      }
                      value={eventDraft.prizeInappType}
                    >
                      <option value="bc">BC'Coins</option>
                      <option value="founder_month">Mois fondateur</option>
                    </select>
                  </label>
                  <label className="space-y-2">
                    <span className="text-xs uppercase tracking-[0.16em] text-white/40">Quantité</span>
                    <input
                      className="bb-input"
                      min={0}
                      onChange={(e) =>
                        setEventDraft((d) => (d ? { ...d, prizeInappAmount: e.target.value } : d))
                      }
                      type="number"
                      value={eventDraft.prizeInappAmount}
                    />
                  </label>
                </div>
              )}
              <label className="flex items-center gap-3 rounded-[18px] border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/70">
                <input
                  checked={eventDraft.isActive}
                  onChange={(e) => setEventDraft((d) => (d ? { ...d, isActive: e.target.checked } : d))}
                  type="checkbox"
                />
                <span>Actif (1 seul à la fois)</span>
              </label>
              <label className="flex items-center gap-3 rounded-[18px] border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/70">
                <input
                  checked={eventDraft.consolationEnabled}
                  onChange={(e) =>
                    setEventDraft((d) => (d ? { ...d, consolationEnabled: e.target.checked } : d))
                  }
                  type="checkbox"
                />
                <span>Box de consolation</span>
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                className="bb-button-brand"
                disabled={eventBusy}
                onClick={() => {
                  void saveEvent();
                }}
                type="button"
              >
                {eventBusy ? "Enregistrement..." : "Enregistrer"}
              </button>
              <button className="bb-button-ghost" onClick={() => setEventDraft(null)} type="button">
                Annuler
              </button>
            </div>
          </div>
        )}

        <div className="mt-5 grid gap-3">
          {events.length === 0 ? (
            <p className="text-sm text-white/45">Aucun événement pour le moment.</p>
          ) : (
            events.map((event) => (
              <div
                className="rounded-[22px] border border-white/10 bg-white/[0.03] p-4"
                key={event.id}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold text-white">{event.title}</span>
                  <span className="bb-pill border-white/10 bg-white/[0.04] text-white/60">
                    {audienceLabel[event.audience] ?? event.audience}
                  </span>
                  {event.isActive ? (
                    <span className="bb-pill border-emerald-300/30 bg-emerald-300/10 text-emerald-100">
                      Actif
                    </span>
                  ) : (
                    <span className="bb-pill border-white/10 bg-white/[0.04] text-white/45">Inactif</span>
                  )}
                  <span className="bb-pill border-white/10 bg-white/[0.04] text-white/60">
                    {event.participants} participant(s)
                  </span>
                  {event.winnerName && (
                    <span className="bb-pill border-accent/30 bg-accent/10 text-accentSoft">
                      Gagnant : {event.winnerName}
                    </span>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    className="bb-button-ghost px-3 py-2"
                    disabled={eventBusy}
                    onClick={() => {
                      void eventAction(event.id, "/active", { active: !event.isActive });
                    }}
                    type="button"
                  >
                    {event.isActive ? "Désactiver" : "Activer"}
                  </button>
                  <button
                    className="bb-button-brand px-3 py-2"
                    onClick={() => setDrawEvent(event)}
                    type="button"
                  >
                    <Trophy className="mr-1.5 h-4 w-4" />
                    Tirer au sort
                  </button>
                  <button
                    className="bb-button-ghost px-3 py-2"
                    onClick={() => openEditEvent(event)}
                    type="button"
                  >
                    Modifier
                  </button>
                  <button
                    className="bb-button-ghost px-3 py-2"
                    disabled={participantsBusy && openParticipantsEventId === event.id}
                    onClick={() => {
                      void toggleEventParticipants(event.id);
                    }}
                    type="button"
                  >
                    <Users className="mr-1.5 h-4 w-4" />
                    {openParticipantsEventId === event.id ? "Masquer" : "Participants"}
                  </button>
                  <button
                    className="bb-button-ghost px-3 py-2 text-rose-100"
                    disabled={eventBusy}
                    onClick={() => {
                      void deleteEvent(event.id);
                    }}
                    type="button"
                  >
                    Supprimer
                  </button>
                </div>

                {openParticipantsEventId === event.id && (
                  <div className="mt-3 rounded-[18px] border border-white/10 bg-black/20 p-3">
                    {participantsBusy ? (
                      <p className="text-sm text-white/55">Chargement des participants...</p>
                    ) : (participantsByEvent[event.id]?.length ?? 0) === 0 ? (
                      <p className="text-sm text-white/55">Aucun participant pour le moment.</p>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between px-1 text-[11px] uppercase tracking-[0.14em] text-white/40">
                          <span>Participant</span>
                          <span>Tickets</span>
                        </div>
                        {participantsByEvent[event.id]?.map((p) => (
                          <div
                            className="flex items-center justify-between gap-3 rounded-[12px] border border-white/8 bg-white/[0.03] px-3 py-2"
                            key={p.clientId}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-white">
                                {p.clientName || "Client"}
                                {p.cardCode ? (
                                  <span className="ml-2 text-xs font-normal text-white/40">
                                    {p.cardCode}
                                  </span>
                                ) : null}
                                {p.isFounder ? (
                                  <span className="ml-2 text-xs font-normal text-accentSoft">
                                    Fondateur
                                  </span>
                                ) : null}
                              </p>
                              {p.consolationLabel ? (
                                <p className="truncate text-xs text-white/45">
                                  Lot : {p.consolationLabel}
                                </p>
                              ) : null}
                            </div>
                            <span className="shrink-0 text-sm font-bold text-accentSoft">
                              🎟️ {p.tickets}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Edition des participants du tirage (collage / ajout manuel) */}
                    <div className="mt-4 border-t border-white/10 pt-4">
                      <p className="text-[11px] uppercase tracking-[0.14em] text-white/40">
                        Noms ajoutés à la main (tirage)
                      </p>
                      <p className="mt-1 text-xs text-white/45">
                        Un nom par ligne (ex. liste collée depuis Instagram). Ils s'ajoutent aux
                        participants de l'app pour le tirage.
                      </p>
                      <textarea
                        className="bb-textarea mt-2 min-h-[90px] text-xs"
                        onChange={(e) =>
                          setDrawNamesDraft((d) => ({ ...d, [event.id]: e.target.value }))
                        }
                        placeholder={"Marie Dupont\nKevin Martin\n..."}
                        value={drawNamesDraft[event.id] ?? (event.drawNames || []).join("\n")}
                      />
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-white/45">
                          {participantsByEvent[event.id]?.length ?? event.participants} de l'app
                          {(event.drawNames?.length ?? 0) > 0
                            ? ` + ${event.drawNames?.length} ajoute(s)`
                            : ""}
                        </span>
                        <button
                          className="bb-button-brand px-4 py-2 text-xs"
                          onClick={() => {
                            void saveDrawNames(event.id);
                          }}
                          type="button"
                        >
                          Enregistrer la liste
                        </button>
                      </div>
                    </div>

                    {/* Historique des tirages */}
                    {(event.drawHistory?.length ?? 0) > 0 && (
                      <div className="mt-4 border-t border-white/10 pt-4">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-white/40">
                          Historique des tirages
                        </p>
                        <div className="mt-2 space-y-2">
                          {event.drawHistory?.map((draw, index) => (
                            <div
                              className="rounded-[12px] border border-white/8 bg-white/[0.03] px-3 py-2"
                              key={index}
                            >
                              <p className="text-xs text-white/45">
                                {formatUnixDateTimeFR(draw.drawnAt)} · {draw.participantCount}{" "}
                                participant(s)
                              </p>
                              <p className="mt-1 text-sm font-semibold text-accentSoft">
                                {draw.winners.length > 0
                                  ? draw.winners.join(", ")
                                  : "Aucun gagnant enregistré"}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </article>
    );
  }

  // Menu admin unique (marque + toutes les sections + notifs + deconnexion).
  // Utilise par le rail desktop ET le tiroir mobile (onNavigate ferme le tiroir).
  function renderAdminMenu(onNavigate?: () => void) {
    return (
      <div className="admin-menu space-y-3">
        <div className="bb-surface-strong flex items-center gap-2.5 p-4">
          <img
            alt=""
            className="h-9 w-9 rounded-xl object-cover ring-1 ring-white/10"
            src="/app-icon-192.png"
          />
          <div className="leading-none">
            <p className="bb-display text-sm font-bold text-white">Bryan Cars</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-white/40">Admin</p>
          </div>
        </div>

        <nav className="bb-surface space-y-1 p-2">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = adminSection === item.key;
            const badge = adminNavBadges[item.key] ?? 0;
            return (
              <Link
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition duration-200",
                  active ? "bb-tab-active text-white" : "text-white/60 hover:bg-white/[0.05] hover:text-white",
                )}
                aria-current={active ? "page" : undefined}
                key={item.key}
                onClick={onNavigate}
                to={adminSectionHrefs[item.key]}
              >
                {active && <ActiveNavIndicator id={onNavigate ? "admin-mobile" : "admin-desktop"} />}
                <Icon className={cn("h-4 w-4 shrink-0", active ? "text-accent" : "text-white/45")} />
                <span className="flex-1">{item.label}</span>
                {badge > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white">
                    {badge > 9 ? "9+" : badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="bb-surface space-y-1 p-2">
          {pushPermission !== "unsupported" && (
            <button
              className={cn(
                "flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition duration-200",
                pushEffectivelyActive
                  ? "text-emerald-100"
                  : "text-white/60 hover:bg-white/[0.05] hover:text-white",
              )}
              disabled={pushBusy || pushEffectivelyActive}
              onClick={() => {
                void handleEnablePush();
              }}
              type="button"
            >
              {pushEffectivelyActive ? (
                <BellRing className="h-4 w-4 shrink-0 text-emerald-200" />
              ) : (
                <Bell className="h-4 w-4 shrink-0 text-white/45" />
              )}
              <span className="flex-1 text-left">
                {pushBusy
                  ? "Activation..."
                  : pushEffectivelyActive
                    ? "Notifications activées"
                    : pushPermission === "granted"
                      ? "Notifications à réactiver"
                      : "Activer les notifications"}
              </span>
            </button>
          )}
          <InstallAppButton
            appName="Bryan Cars Admin"
            className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-white/60 transition duration-200 hover:bg-white/[0.05] hover:text-white"
            startUrl="/admin"
          />
          <a
            className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-rose-200/80 transition duration-200 hover:bg-rose-500/10 hover:text-rose-100"
            href="/logout"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className="flex-1">Se déconnecter</span>
          </a>
        </div>
      </div>
    );
  }

  // Devis : demande, chiffrage, paiement puis planification par le client.
  function renderQuotesPage() {
    const focusedQuoteId = Number(new URLSearchParams(location.search).get("quoteId") || 0);
    const activeQuotes = quotes
      .filter((quote) => quote.status !== "archived")
      .sort((a, b) => Number(b.id === focusedQuoteId) - Number(a.id === focusedQuoteId));
    const pendingQuotes = activeQuotes.filter((quote) => quote.status === "pending");
    return (
      <section className="bb-surface p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="bb-eyebrow">Devis</p>
            <h2 className="bb-display mt-2 text-2xl font-semibold text-white">Demandes de devis</h2>
            <p className="mt-2 text-sm text-white/55">
              Fixez le montant exact. Le client paie ou refuse, puis choisit son créneau
              uniquement après confirmation du paiement.
            </p>
          </div>
          <span
            className={cn(
              "bb-pill",
              pendingQuotes.length > 0
                ? "border-amber-300/25 bg-amber-300/10 text-amber-200"
                : "border-emerald-300/25 bg-emerald-300/10 text-emerald-200",
            )}
          >
            {pendingQuotes.length} en attente
          </span>
        </div>

        {activeQuotes.length === 0 ? (
          <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-10 text-center">
            <span className="inline-grid h-12 w-12 place-items-center rounded-2xl border border-white/12 bg-white/[0.04] text-white/40">
              <FileText className="h-6 w-6" />
            </span>
            <p className="text-sm text-white/55">Aucune demande de devis active pour le moment.</p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {activeQuotes.map((quote) => {
              const answered = quote.status === "answered" || quote.status === "accepted";
              const paid = quote.status === "paid" || quote.paymentStatus === "paid";
              const refused = quote.status === "refused";
              const paymentStarted = quote.paymentStatus === "pending";
              const editable = !paid && !refused && !paymentStarted;
              const priceValue =
                quotePriceDrafts[quote.id] ??
                (quote.estimatedPriceCents
                  ? (quote.estimatedPriceCents / 100).toFixed(2)
                  : "");
              const busy = quoteBusyId === quote.id;
              const vehicleName = quote.vehicle?.model || quote.vehicle?.label || quote.client.vehicleModel || "Véhicule non renseigné";
              const vehiclePlate = quote.vehicle?.plate || quote.client.vehiclePlate;
              return (
                <article
                  key={quote.id}
                  className={cn(
                    "rounded-2xl border p-4",
                    quote.id === focusedQuoteId && "ring-2 ring-accent/60 ring-offset-2 ring-offset-black",
                    paid
                      ? "border-emerald-300/20 bg-emerald-300/[0.035]"
                      : refused
                        ? "border-rose-300/18 bg-rose-400/[0.03]"
                        : answered
                          ? "border-sky-300/18 bg-sky-300/[0.025]"
                          : "border-amber-300/20 bg-amber-300/[0.04]",
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-white">
                          {quote.client.fullName || "Client"}
                        </h3>
                        <span className="bb-pill border-white/12 bg-white/[0.04] text-white/60">
                          {quote.subscriber?.planName ??
                            (quote.client.clientType === "pro" ? "Pro" : quote.client.isFounder ? "Fondateur" : "Sans abonnement")}
                        </span>
                        {paid ? (
                          <span className="bb-pill border-emerald-300/25 bg-emerald-300/10 text-emerald-200">Payé · à planifier</span>
                        ) : refused ? (
                          <span className="bb-pill border-rose-300/25 bg-rose-400/10 text-rose-100">Refusé</span>
                        ) : paymentStarted ? (
                          <span className="bb-pill border-violet-300/25 bg-violet-300/10 text-violet-100">Paiement en cours</span>
                        ) : answered ? (
                          <span className="bb-pill border-sky-300/25 bg-sky-300/10 text-sky-100">Envoyé · {formatMoneyCents(quote.amountDueCents || quote.estimatedPriceCents)}</span>
                        ) : (
                          <span className="bb-pill border-amber-300/25 bg-amber-300/10 text-amber-100">
                            En attente
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-white/45">
                        {vehicleName}{vehiclePlate ? ` · ${vehiclePlate}` : ""}
                        {quote.client.phone ? ` · ${quote.client.phone}` : ""}
                      </p>
                    </div>
                    {!paid && !paymentStarted && <button
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 shadow-sm transition hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-100 active:scale-95 disabled:opacity-50"
                      disabled={busy}
                      onClick={() => void archiveQuote(quote.id)}
                      type="button"
                      title="Archiver ce devis"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>Archiver</span>
                    </button>}
                  </div>

                  {quote.vehicleConditionScore != null && (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
                      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/40">État annoncé du véhicule</span>
                      <span className="rounded-full border border-[#e8c98a]/25 bg-[#e8c98a]/10 px-2.5 py-1 text-xs font-black text-[#f4dca0]">{quote.vehicleConditionScore}/10</span>
                    </div>
                  )}

                  {quote.description && (
                    <p className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3 text-sm leading-6 text-white/70">
                      {quote.description}
                    </p>
                  )}

                  {!!quote.discountCents && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.06] px-3 py-2.5">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-100/60">Remise parrainage automatique</p>
                        <p className="mt-1 text-sm font-bold text-emerald-100">-{quote.discountPercent} % · {formatMoneyCents(quote.discountCents)} déduits</p>
                      </div>
                      <p className="text-right text-xs text-white/55">Prix saisi {formatMoneyCents(quote.estimatedPriceCents)}<br /><strong className="text-white">Client : {formatMoneyCents(quote.amountDueCents)}</strong></p>
                    </div>
                  )}

                  {refused && (
                    <div className="mt-3 rounded-xl border border-rose-300/16 bg-rose-400/[0.05] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-rose-200">Motif du refus</p>
                      <p className="mt-2 text-sm font-semibold text-white">{quoteRefusalLabel(quote.refusalReason)}</p>
                      {quote.refusalComment && <p className="mt-1 text-sm leading-6 text-white/60">{quote.refusalComment}</p>}
                    </div>
                  )}

                  {quote.serviceItems.length > 0 && (
                    <div className="mt-3 rounded-xl border border-[#e8c98a]/18 bg-[#e8c98a]/[0.045] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#e8c98a]">Panier de prestations</p>
                      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                        {quote.serviceItems.map((service) => <li className="flex items-start gap-2 text-xs text-white/70" key={service.key}><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e8c98a]" />{service.label}</li>)}
                      </ul>
                    </div>
                  )}

                  {quote.photos.length > 0 && (
                    <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                      {quote.photos.map((url, i) => (
                        <button
                          className="block aspect-square overflow-hidden rounded-xl border border-white/10 bg-black/30 hover:border-[#e8c98a] transition-all cursor-pointer"
                          key={url}
                          onClick={() =>
                            openLightbox(
                              quote.photos.map((imgUrl, idx) => ({
                                id: `quote-${quote.id}-${idx}`,
                                url: imgUrl,
                                label: `Photo Devis ${quote.client?.fullName || "Client"} (${idx + 1}/${quote.photos.length})`,
                              })),
                              url,
                            )
                          }
                          type="button"
                        >
                          <img alt={`Photo devis ${i + 1}`} className="h-full w-full object-cover hover:scale-105 transition-transform" src={url} />
                        </button>
                      ))}
                    </div>
                  )}

                  {editable ? (
                    <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                      <p className="text-xs uppercase tracking-[0.16em] text-white/40">Prix exact du devis (€)</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <input className="bb-input max-w-[220px]" min={0.01} onChange={(event) => setQuotePriceDrafts((current) => ({ ...current, [quote.id]: event.target.value }))} placeholder="Ex : 450,00" step="0.01" type="number" value={priceValue} />
                      </div>
                      <input className="bb-input mt-2" onChange={(event) => setQuoteCommentDrafts((current) => ({ ...current, [quote.id]: event.target.value }))} placeholder="Justification ou commentaire pour le client" value={quoteCommentDrafts[quote.id] ?? quote.adminComment ?? ""} />
                      {quote.subscriber && (
                        <p className="mt-2 text-sm text-accentSoft">
                          Abonné {quote.subscriber.planName}, {formatMoneyCents(quote.subscriber.priceCents)} par échéance : un soin hors abonnement se chiffre au-dessus.
                        </p>
                      )}
                      <p className="mt-2 text-[11px] leading-5 text-white/38">Saisissez le prix normal. Si une remise de parrainage est disponible, elle sera calculée automatiquement lors de l&apos;envoi.</p>
                      <button className="bb-button-brand mt-3 justify-center" disabled={busy} onClick={() => void answerQuote(quote)} type="button">
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        {busy ? "Envoi..." : answered ? "Mettre à jour le devis" : "Envoyer le devis"}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/38">Montant du devis</p>
                        <p className="mt-1 text-xl font-bold text-white">{formatMoneyCents(quote.amountDueCents || quote.estimatedPriceCents)}</p>
                      </div>
                      <p className="max-w-md text-right text-xs leading-5 text-white/48">
                        {paid ? "Paiement reçu. Le devis reste ici jusqu'au choix du créneau par le client." : refused ? "Le client a refusé cette proposition. Vous pouvez l'archiver." : "Le paiement a démarré : le montant est verrouillé pour éviter toute incohérence."}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  function renderPartnerSalesPage() {
    const paidCount = partnerOrders.filter((order) => order.status === "paid").length;
    const pendingCount = partnerOrders.filter((order) => order.status === "pending").length;
    const publicSalesLink = `${window.location.origin}/preparation-vente`;
    return (
      <section className="space-y-4">
        <article className="bb-surface p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="bb-eyebrow">Préparation vente</p>
              <h2 className="bb-display mt-2 text-2xl font-semibold text-white">Lien public et commandes</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">Partagez ce lien directement à n&apos;importe quel client. Il choisit son forfait, renseigne son véhicule et ses photos, puis paie en ligne. Les liens des pros continuent d&apos;identifier le partenaire apporteur.</p>
            </div>
            <div className="flex gap-2"><span className="bb-pill border-amber-300/25 bg-amber-300/10 text-amber-100">{pendingCount} en attente</span><span className="bb-pill border-emerald-300/25 bg-emerald-300/10 text-emerald-100">{paidCount} payé{paidCount > 1 ? "s" : ""}</span></div>
          </div>

          <div className="mt-5 grid gap-4 rounded-[18px] border border-[#e8c98a]/20 bg-[linear-gradient(135deg,rgba(232,201,138,.10),rgba(255,255,255,.025))] p-4 sm:grid-cols-[1fr_auto] sm:items-center md:p-5">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#e8c98a]">Lien permanent Bryan Cars</p>
              <p className="mt-2 text-sm leading-6 text-white/62">À envoyer par SMS, WhatsApp ou e-mail. Aucun compte n&apos;est nécessaire pour commander.</p>
              <div className="mt-3 flex flex-col gap-2 lg:flex-row">
                <input className="bb-input min-w-0 flex-1" onFocus={(event) => event.currentTarget.select()} readOnly value={publicSalesLink} />
                <button className="bb-button-steel justify-center" onClick={() => void navigator.clipboard.writeText(publicSalesLink).catch(() => undefined)} type="button"><Copy className="mr-2 h-4 w-4" />Copier</button>
                <a className="bb-button-ghost justify-center" href={publicSalesLink} rel="noreferrer" target="_blank"><ExternalLink className="mr-2 h-4 w-4" />Ouvrir</a>
              </div>
            </div>
            <div className="mx-auto rounded-2xl bg-white p-3 shadow-[0_16px_44px_rgba(0,0,0,.35)]"><QrCodeImage className="h-32 w-32" value={publicSalesLink} /></div>
          </div>
        </article>

        {partnerOrders.length === 0 ? (
          <article className="bb-surface grid min-h-48 place-items-center p-8 text-center"><div><CarFront className="mx-auto h-9 w-9 text-white/30" /><p className="mt-3 text-sm text-white/50">Aucune commande Préparation vente pour le moment.</p></div></article>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {partnerOrders.map((order) => {
              const paid = order.status === "paid";
              return (
                <article className={cn("bb-surface overflow-hidden p-5", paid && "border-emerald-300/20")} key={order.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-semibold text-white">{order.forfaitLabel}</h3><span className={cn("bb-pill", paid ? "border-emerald-300/25 bg-emerald-300/10 text-emerald-100" : "border-amber-300/25 bg-amber-300/10 text-amber-100")}>{paid ? "Payé" : order.status === "pending" ? "Paiement en attente" : order.status}</span></div><p className="mt-1 text-xs text-white/42">via {order.partnerLabel || "Lien direct Bryan Cars"} · {formatUnixDateTimeFR(order.createdAt)}</p></div>
                    <p className="text-xl font-bold text-[#e8c98a]">{formatMoneyCents(order.amountCents)}</p>
                  </div>

                  <div className="mt-4 grid gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 sm:grid-cols-2">
                    <div><p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/38">Client</p><p className="mt-1.5 text-sm font-semibold text-white">{order.customerName || "Non renseigné"}</p>{order.customerEmail && <a className="mt-1 block text-xs text-white/58 hover:text-white" href={`mailto:${order.customerEmail}`}>{order.customerEmail}</a>}{order.customerPhone && <a className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#e8c98a] hover:underline" href={`tel:${order.customerPhone}`}><Phone className="h-3.5 w-3.5" />{order.customerPhone}</a>}</div>
                    <div><p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/38">Véhicule</p><p className="mt-1.5 text-sm font-semibold text-white">{order.vehicleModel || "Non renseigné"}</p>{order.vehiclePlate && <p className="mt-1 text-xs text-white/58">{order.vehiclePlate}</p>}</div>
                  </div>
                  {order.vehicleDetails && <p className="mt-3 rounded-xl border border-white/8 bg-white/[0.025] p-3 text-sm leading-6 text-white/62">{order.vehicleDetails}</p>}
                  {order.photos.length > 0 && <div className="mt-3 grid grid-cols-5 gap-2">{order.photos.map((url, index) => <button className="aspect-square overflow-hidden rounded-xl border border-white/10 bg-black/30 hover:border-[#e8c98a]" key={url} onClick={() => openLightbox(order.photos.map((photo, photoIndex) => ({ id: `partner-${order.id}-${photoIndex}`, url: photo, label: `${order.vehicleModel || "Véhicule"} (${photoIndex + 1}/${order.photos.length})` })), url)} type="button"><img alt={`Véhicule ${index + 1}`} className="h-full w-full object-cover" src={url} /></button>)}</div>}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white/45"><span>Réf. {order.checkoutReference}</span>{paid && order.paidAt && <span className="font-semibold text-emerald-200">Payé le {formatUnixDateTimeFR(order.paidAt)}</span>}</div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // Archives : devis archives + livraisons effectuees, consultes fiche par
  // fiche avec la meme navigation precedent/suivant que le workflow Livraison.
  function renderArchivesPage() {
    const archivedQuotes = quotes.filter((quote) => quote.status === "archived");
    const selectedQuote =
      archivedQuotes.find((quote) => quote.id === selectedArchivedQuoteId) ??
      archivedQuotes[0] ??
      null;
    const quoteIndex = selectedQuote
      ? archivedQuotes.findIndex((quote) => quote.id === selectedQuote.id)
      : -1;
    const selectedDelivery =
      archivedDeliveries.find((appointment) => appointment.id === selectedAppointmentId) ??
      archivedDeliveries[0] ??
      null;
    const deliveryIndex = selectedDelivery
      ? archivedDeliveries.findIndex((appointment) => appointment.id === selectedDelivery.id)
      : -1;

    return (
      <section className="bb-surface p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="bb-eyebrow">Archives</p>
            <h2 className="bb-display mt-2 text-2xl font-semibold text-white">
              Historique des dossiers
            </h2>
            <p className="mt-2 text-sm text-white/55">
              Retrouvez les devis rangés et toutes les livraisons déjà effectuées.
            </p>
          </div>
          <span className="bb-pill border-white/12 bg-white/[0.04] text-white/70">
            {archivedQuotes.length + archivedDeliveries.length} élément
            {archivedQuotes.length + archivedDeliveries.length > 1 ? "s" : ""}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-[22px] border border-white/10 bg-black/20 p-1.5">
          {([
            { key: "quotes", label: "Devis", count: archivedQuotes.length, icon: FileText },
            { key: "deliveries", label: "Livraisons", count: archivedDeliveries.length, icon: Truck },
          ] as const).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                className={cn(
                  "flex min-h-[48px] items-center justify-center gap-2 rounded-[17px] px-3 text-sm font-semibold transition",
                  archiveTab === tab.key
                    ? "bg-accent/15 text-white shadow-[0_0_0_1px_rgb(var(--bb-accent-rgb)/0.35)]"
                    : "text-white/55 hover:bg-white/[0.04] hover:text-white/80",
                )}
                key={tab.key}
                onClick={() => {
                  setArchiveTab(tab.key);
                  if (tab.key === "deliveries" && archivedDeliveries[0]) {
                    focusArchivedDelivery(archivedDeliveries[0]);
                  }
                }}
                type="button"
              >
                <Icon className="h-4 w-4" />
                {tab.label}
                <span className="bb-pill border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px]">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {archiveTab === "quotes" ? (
          !selectedQuote ? (
            <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-10 text-center">
              <Archive className="h-6 w-6 text-white/35" />
              <p className="text-sm text-white/55">Aucun devis archivé pour le moment.</p>
            </div>
          ) : (
            <article className="mt-5 rounded-[18px] border border-white/10 bg-white/[0.02] p-4 md:p-5">
              <div className="mb-5 flex items-center justify-between gap-3 border-b border-white/10 pb-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
                  Devis archive
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    aria-label="Devis précédent"
                    className="bb-icon-btn h-9 w-9"
                    disabled={quoteIndex <= 0}
                    onClick={() => setSelectedArchivedQuoteId(archivedQuotes[quoteIndex - 1]?.id ?? null)}
                    type="button"
                  >
                    <ArrowRight className="h-4 w-4 rotate-180" />
                  </button>
                  <span className="min-w-[58px] text-center text-xs font-semibold tabular-nums text-white/45">
                    {quoteIndex + 1}/{archivedQuotes.length}
                  </span>
                  <button
                    aria-label="Devis suivant"
                    className="bb-icon-btn h-9 w-9"
                    disabled={quoteIndex < 0 || quoteIndex >= archivedQuotes.length - 1}
                    onClick={() => setSelectedArchivedQuoteId(archivedQuotes[quoteIndex + 1]?.id ?? null)}
                    type="button"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-semibold text-white">
                      {selectedQuote.client.fullName || "Client"}
                    </h3>
                    <span className="bb-pill border-white/15 bg-white/10 text-white/70">
                      Archive
                    </span>
                    {selectedQuote.estimatedPriceCents && (
                      <span className="bb-pill border-emerald-300/25 bg-emerald-300/10 text-emerald-200">
                        {formatMoneyCents(selectedQuote.amountDueCents || selectedQuote.estimatedPriceCents)}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-white/50">
                    {selectedQuote.vehicle?.model || selectedQuote.vehicle?.label || selectedQuote.client.vehicleModel || "Véhicule non renseigné"}
                    {(selectedQuote.vehicle?.plate || selectedQuote.client.vehiclePlate) ? ` · ${selectedQuote.vehicle?.plate || selectedQuote.client.vehiclePlate}` : ""}
                    {selectedQuote.client.phone ? ` · ${selectedQuote.client.phone}` : ""}
                    {selectedQuote.client.email ? ` · ${selectedQuote.client.email}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!selectedQuote.appointmentId && <button
                    className="bb-button-ghost px-3 py-2 text-xs"
                    disabled={quoteBusyId === selectedQuote.id}
                    onClick={() => void unarchiveQuote(selectedQuote.id)}
                    type="button"
                  >
                    <ArchiveRestore className="mr-1.5 h-3.5 w-3.5" />
                    Désarchiver
                  </button>}
                  <button
                    className="inline-flex items-center rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200"
                    disabled={quoteBusyId === selectedQuote.id}
                    onClick={() => void deleteQuote(selectedQuote.id)}
                    type="button"
                  >
                    <XCircle className="mr-1.5 h-3.5 w-3.5" />
                    Supprimer
                  </button>
                </div>
              </div>

              {selectedQuote.appointmentId && (
                <div className="mt-4 rounded-xl border border-emerald-300/18 bg-emerald-300/[0.05] p-3 text-sm text-emerald-100">
                  <CheckCircle2 className="mr-2 inline h-4 w-4" />Devis payé et converti en rendez-vous #{selectedQuote.appointmentId}.
                </div>
              )}

              {selectedQuote.description && (
                <p className="mt-4 rounded-xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/70">
                  {selectedQuote.description}
                </p>
              )}
              {selectedQuote.adminComment && (
                <p className="mt-3 text-sm leading-6 text-white/55">{selectedQuote.adminComment}</p>
              )}
              {selectedQuote.refusalReason && (
                <div className="mt-3 rounded-xl border border-rose-300/16 bg-rose-400/[0.04] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-rose-200">Refus client</p>
                  <p className="mt-2 text-sm font-semibold text-white">{quoteRefusalLabel(selectedQuote.refusalReason)}</p>
                  {selectedQuote.refusalComment && <p className="mt-1 text-sm text-white/58">{selectedQuote.refusalComment}</p>}
                </div>
              )}
              {selectedQuote.serviceItems.length > 0 && (
                <div className="mt-4 rounded-xl border border-accent/18 bg-accent/[0.04] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-accentSoft">Prestations du devis</p>
                  <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {selectedQuote.serviceItems.map((service) => <li className="flex items-start gap-2 text-xs text-white/70" key={service.key}><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />{service.label}</li>)}
                  </ul>
                </div>
              )}
              {selectedQuote.photos.length > 0 && (
                <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {selectedQuote.photos.map((url, index) => (
                    <button
                      className="aspect-square overflow-hidden rounded-xl border border-white/10 bg-black/30"
                      key={url}
                      onClick={() =>
                        openLightbox(
                          selectedQuote.photos.map((photoUrl, photoIndex) => ({
                            id: `quote-${selectedQuote.id}-${photoIndex}`,
                            url: photoUrl,
                            label: `Photo devis (${photoIndex + 1}/${selectedQuote.photos.length})`,
                          })),
                          url,
                        )
                      }
                      type="button"
                    >
                      <img alt={`Photo devis ${index + 1}`} className="h-full w-full object-cover" src={url} />
                    </button>
                  ))}
                </div>
              )}
            </article>
          )
        ) : !selectedDelivery ? (
          <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-10 text-center">
            <Truck className="h-6 w-6 text-white/35" />
            <p className="text-sm text-white/55">Aucune livraison effectuée pour le moment.</p>
          </div>
        ) : (
          <article className="mt-5 rounded-[18px] border border-emerald-300/15 bg-emerald-300/[0.03] p-4 md:p-5">
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-white/10 pb-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-200/70">
                Livraison effectuée
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  aria-label="Livraison précédente"
                  className="bb-icon-btn h-9 w-9"
                  disabled={deliveryIndex <= 0}
                  onClick={() => {
                    const previous = archivedDeliveries[deliveryIndex - 1];
                    if (previous) focusArchivedDelivery(previous);
                  }}
                  type="button"
                >
                  <ArrowRight className="h-4 w-4 rotate-180" />
                </button>
                <span className="min-w-[58px] text-center text-xs font-semibold tabular-nums text-white/45">
                  {deliveryIndex + 1}/{archivedDeliveries.length}
                </span>
                <button
                  aria-label="Livraison suivante"
                  className="bb-icon-btn h-9 w-9"
                  disabled={deliveryIndex < 0 || deliveryIndex >= archivedDeliveries.length - 1}
                  onClick={() => {
                    const next = archivedDeliveries[deliveryIndex + 1];
                    if (next) focusArchivedDelivery(next);
                  }}
                  type="button"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="bb-display text-2xl font-semibold text-white">
                  {selectedDelivery.clientName || "Client"}
                </h3>
                <p className="mt-2 text-sm text-white/55">
                  {formatDateFR(selectedDelivery.date)} · {slotLabel(appointmentSlot(selectedDelivery))} · {formatTimeHHMM(selectedDelivery.time)}
                </p>
              </div>
              <span className="bb-pill border-emerald-300/25 bg-emerald-300/10 text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Effectuée
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-[20px] border border-white/10 bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-white/35">Véhicule</p>
                <p className="mt-2 text-sm font-semibold text-white">
                  {selectedDelivery.vehicleModel || "Véhicule non renseigné"}
                </p>
              </div>
              <div className="rounded-[20px] border border-white/10 bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-white/35">Lieu</p>
                <p className="mt-2 text-sm font-semibold text-white">
                  {locationLabel(selectedDelivery.location)}
                </p>
              </div>
            </div>

            {selectedDelivery.adminNote && (
              <div className="mt-4 rounded-[20px] border border-white/10 bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-white/35">Compte-rendu</p>
                <p className="mt-2 text-sm leading-6 text-white/70">{selectedDelivery.adminNote}</p>
              </div>
            )}
            {selectedDelivery.userRating && (
              <div className="mt-4 rounded-[20px] border border-white/10 bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-white/35">Avis client</p>
                <p className="mt-2 text-sm text-white/70">
                  {selectedDelivery.userRating}/5{selectedDelivery.userReview ? ` · ${selectedDelivery.userReview}` : ""}
                </p>
              </div>
            )}
            {publicAppointmentPhotos.length > 0 && selectedAppointment?.id === selectedDelivery.id && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {publicAppointmentPhotos.map((photo) => (
                  <button
                    className="overflow-hidden rounded-[18px] border border-white/10 bg-black/30"
                    key={photo.id}
                    onClick={() =>
                      openLightbox(
                        publicAppointmentPhotos.map((entry) => ({
                          id: `archive-delivery-${entry.id}`,
                          url: entry.url,
                          label: entry.caption,
                        })),
                        photo.url,
                      )
                    }
                    type="button"
                  >
                    <img alt={photo.caption || "Photo livraison"} className="h-28 w-full object-cover" src={photo.url} />
                  </button>
                ))}
              </div>
            )}
          </article>
        )}
      </section>
    );
  }

  async function uploadAdminVehiclePhoto(vehicleId: number, file: File) {
    if (!selectedClient) return;
    setVehiclePhotoBusyId(vehicleId);
    try {
      const payload = new FormData();
      payload.append("image", file);
      const response = await fetch(
        `/api/admin/clients/${selectedClient.client.id}/vehicles/${vehicleId}/photo`,
        { method: "POST", body: payload },
      );
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) {
        showToast("Impossible de mettre à jour la photo du véhicule.");
        return;
      }
      setSelectedClient((current) =>
        current ? { ...current, vehicles: json.vehicles ?? current.vehicles } : current,
      );
      showToast("Photo du véhicule mise à jour.");
    } catch (_error) {
      showToast("Erreur réseau pendant l'envoi de la photo.");
    } finally {
      setVehiclePhotoBusyId(null);
    }
  }

  function plannedPriceCentsFor(appointment: AdminAppointment) {
    const raw = customPriceDrafts[appointment.id]?.replace(",", ".");
    const euros = raw ? Number(raw) : Number.NaN;
    if (Number.isFinite(euros) && euros > 0) return Math.round(euros * 100);
    return appointment.approvedPriceCents || appointment.standardPriceCents || 0;
  }


  function renderLandingStatsPanel() {
    const ls = landingStatsData;
    if (!ls) return null;

    const eventLabels: Record<string, { label: string; icon: string }> = {
      pageview: { label: "Vues de la page d'accueil", icon: "👁️" },
      pageview_abonnements: { label: "Vues de la page abonnements", icon: "🔁" },
      click_devis: { label: "Intérêt Devis (Clics Devis)", icon: "📝" },
      click_login: { label: "Connexion (Espace Membre)", icon: "🔑" },
      click_gallery: { label: "Galerie / Photos Avant-Après", icon: "🖼️" },
      click_booking: { label: "Bouton Réservation", icon: "📅" },
      click_review: { label: "Avis Google / Avis clients", icon: "⭐" },
      click_whatsapp: { label: "Bouton WhatsApp", icon: "💬" },
      submit_devis: { label: "Demandes de devis soumises", icon: "✅" },
    };

    const tiles = [
      {
        label: "Vues Landing (Mois)",
        value: String(ls.monthPageviews),
        sub: `${ls.totalPageviews} vues au total (${ls.pageviews24h} ces 24h)`,
        badge: "Fréquentation",
      },
      {
        label: "Visiteurs Uniques (Mois)",
        value: String(ls.monthUniqueVisitors),
        sub: `${ls.totalUniqueVisitors} uniques au total (${ls.uniqueVisitors24h} ces 24h)`,
        badge: "Audience",
      },
      {
        label: "Clics Devis (Uniques)",
        value: String(ls.devisClicksUniques),
        sub: `${ls.eventBreakdown.click_devis?.total || 0} clics au total sur le mois`,
        badge: "Conversion",
      },
      {
        label: "Clics Espace Membre",
        value: String(ls.loginClicksUniques),
        sub: `${ls.eventBreakdown.click_login?.total || 0} tentatives de connexion`,
        badge: "Membres",
      },
    ];

    return (
      <article className="bb-surface p-5 md:p-6 mt-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="bb-eyebrow">Audience Landing Page</p>
            <h2 className="mt-1 text-xl font-semibold text-white">Visites & Interactions</h2>
            <p className="mt-1 text-xs text-white/55">
              Suivi en temps réel de la fréquentation de la page d'accueil et des actions des visiteurs.
            </p>
          </div>
          <span className="bb-pill border-amber-300/25 bg-amber-300/10 text-amber-200">
            {ls.pageviews24h} visites ces 24h
          </span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map((tile) => (
            <div
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 relative overflow-hidden"
              key={tile.label}
            >
              <div className="flex items-center justify-between text-xs text-white/45 mb-2">
                <span>{tile.badge}</span>
              </div>
              <p className="text-2xl font-semibold tabular-nums text-white">{tile.value}</p>
              <p className="mt-1 text-sm font-medium text-white/85">{tile.label}</p>
              <p className="mt-0.5 text-xs text-white/45">{tile.sub}</p>
            </div>
          ))}
        </div>

        {Object.keys(ls.eventBreakdown).length > 0 && (
          <div className="mt-6 rounded-2xl border border-white/10 bg-black/20 p-4">
            <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-amber-300" />
              <span>Détail des clics et interactions du mois</span>
            </h3>
            <div className="space-y-2.5">
              {Object.entries(ls.eventBreakdown).map(([type, data]) => {
                const info = eventLabels[type] || { label: type, icon: "📌" };
                const percentage = ls.monthUniqueVisitors > 0
                  ? Math.min(100, Math.round((data.uniques / ls.monthUniqueVisitors) * 100))
                  : 0;
                return (
                  <div key={type} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/80 font-medium flex items-center gap-1.5">
                        <span>{info.icon}</span>
                        <span>{info.label}</span>
                      </span>
                      <span className="text-white/60">
                        <b className="text-white">{data.uniques}</b> uniques ({data.total} clics)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400/70 to-amber-200 rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(4, percentage)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </article>
    );
  }

  function renderStatsPage() {
    return (
      <>
        {renderStatsPanel()}
        {renderLandingStatsPanel()}
        {renderAnalyticsPanel()}
      </>
    );
  }

  function renderEventsPage() {
    return (
      <>
        {renderEventsPanel()}
        {renderGoodiesPanel()}
      </>
    );
  }

  function renderCommsPage() {
    return renderBroadcastPanel();
  }

  function renderSettingsPage() {
    return (
      <>
        {renderCompanySettingsPanel()}
        {renderPatchNotesPanel()}
      </>
    );
  }

  // ── LOT "Accueil actionnable" ──────────────────────────────────────────────
  // Bloc autonome et retirable d'un seul coup : pour l'enlever, supprimer cette
  // fonction + son appel `{renderHomeAttention()}` dans renderHomePage().
  // Montre en un coup d'oeil ce qui demande une action (demandes a valider,
  // livraisons a preparer) + des alertes (clients a recharger, lots a remettre).
  function renderHomeAttention() {
    const topPending = pendingRequests.slice(0, 3);
    const deliveriesToPrep = upcomingAppointments.filter(
      (appointment) => appointment.status === "confirmed",
    );
    const topDeliveries = deliveriesToPrep.slice(0, 3);
    const allClear =
      topPending.length === 0 &&
      topDeliveries.length === 0 &&
      goodiePending === 0 &&
      quotesPendingCount === 0 &&
      subscriptionsToHandle === 0;

    const attentionCard = (
      appointment: AdminAppointment,
      to: string,
      tone: "pending" | "delivery",
    ) => (
      <Link
        className={cn(
          "bb-hover-lift group flex items-start gap-3 rounded-2xl border p-3.5 transition",
          tone === "pending"
            ? "border-amber-300/20 bg-amber-300/[0.05] hover:border-amber-300/40"
            : "border-sky-300/20 bg-sky-300/[0.05] hover:border-sky-300/40",
        )}
        key={appointment.id}
        to={to}
      >
        <span
          className={cn(
            "mt-0.5 inline-grid h-9 w-9 shrink-0 place-items-center rounded-xl border",
            tone === "pending"
              ? "border-amber-300/25 bg-amber-300/[0.08] text-amber-300"
              : "border-sky-300/25 bg-sky-300/[0.08] text-sky-300",
          )}
        >
          {tone === "pending" ? <Clock3 className="h-4 w-4" /> : <Truck className="h-4 w-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-white">
              {appointment.clientName || "Client"}
            </span>
            <span
              className={cn(
                "bb-pill",
                tone === "pending"
                  ? "border-amber-300/25 bg-amber-300/10 text-amber-100"
                  : "border-sky-300/25 bg-sky-300/10 text-sky-100",
              )}
            >
              {slotLabel(appointmentSlot(appointment))}
            </span>
          </span>
          <span className="mt-1 block text-xs text-white/55">
            {formatDateFR(appointment.date)} &middot; {formatTimeHHMM(appointment.time)}
          </span>
          <span className="mt-0.5 block truncate text-xs text-white/40">
            {appointment.vehicleModel || "Véhicule non renseigné"}
          </span>
        </span>
        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-white/30 transition group-hover:translate-x-1 group-hover:text-accent" />
      </Link>
    );

    return (
      <section className="bb-surface p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="bb-eyebrow">À traiter</p>
            <h2 className="mt-1 text-xl font-semibold text-white">Ce qui m'attend</h2>
          </div>
          {allClear && (
            <span className="bb-pill border-emerald-300/25 bg-emerald-300/10 text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Tout est à jour
            </span>
          )}
        </div>

        {allClear ? (
          <p className="mt-4 text-sm leading-6 text-white/55">
            Aucune demande à valider, aucune livraison à préparer. Rien ne presse : profitez-en.
          </p>
        ) : (
          <>
            {(goodiePending > 0 || quotesPendingCount > 0 || subscriptionsToHandle > 0) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {subscriptionsToHandle > 0 && (
                  <Link
                    className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1.5 text-xs font-semibold text-accent transition hover:border-accent/50"
                    to="/admin/abonnements"
                  >
                    <Repeat className="h-3.5 w-3.5" />
                    {subscriptionsToHandle} abonnement{subscriptionsToHandle > 1 ? "s" : ""} à traiter
                  </Link>
                )}
                {quotesPendingCount > 0 && (
                  <Link
                    className="inline-flex items-center gap-2 rounded-full border border-sky-300/30 bg-sky-300/10 px-3.5 py-1.5 text-xs font-semibold text-sky-100 transition hover:border-sky-300/50"
                    to="/admin/devis"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {quotesPendingCount} devis à estimer
                  </Link>
                )}
                {goodiePending > 0 && (
                  <Link
                    className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1.5 text-xs font-semibold text-accent transition hover:border-accent/50"
                    to="/admin/events"
                  >
                    <Gift className="h-3.5 w-3.5" />
                    {goodiePending} lot{goodiePending > 1 ? "s" : ""} à remettre
                  </Link>
                )}
              </div>
            )}

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-grid h-8 w-8 place-items-center rounded-lg border border-amber-300/25 bg-amber-300/10 text-amber-200">
                      <Inbox className="h-4 w-4" />
                    </span>
                    <h3 className="text-sm font-semibold text-white">Demandes à valider</h3>
                    <span className="bb-pill border-amber-300/25 bg-amber-300/10 text-amber-100">
                      {pendingRequests.length}
                    </span>
                  </div>
                  {pendingRequests.length > 0 && (
                    <Link
                      className="text-xs font-medium text-white/55 transition hover:text-accent"
                      to="/admin/appointments"
                    >
                      Tout voir
                    </Link>
                  )}
                </div>
                {topPending.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {topPending.map((appointment) =>
                      attentionCard(appointment, appointmentAdminLink(appointment), "pending"),
                    )}
                    {pendingRequests.length > topPending.length && (
                      <Link
                        className="block pt-1 text-xs text-white/50 transition hover:text-accent"
                        to="/admin/appointments"
                      >
                        + {pendingRequests.length - topPending.length} autre(s) demande(s)
                      </Link>
                    )}
                  </div>
                ) : (
                  <p className="mt-3 text-xs leading-5 text-white/40">Aucune demande en attente.</p>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-grid h-8 w-8 place-items-center rounded-lg border border-sky-300/25 bg-sky-300/10 text-sky-200">
                      <Truck className="h-4 w-4" />
                    </span>
                    <h3 className="text-sm font-semibold text-white">Livraisons à préparer</h3>
                    <span className="bb-pill border-sky-300/25 bg-sky-300/10 text-sky-100">
                      {deliveriesToPrep.length}
                    </span>
                  </div>
                  {deliveriesToPrep.length > 0 && (
                    <Link
                      className="text-xs font-medium text-white/55 transition hover:text-accent"
                      to="/admin/delivery"
                    >
                      Tout voir
                    </Link>
                  )}
                </div>
                {topDeliveries.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {topDeliveries.map((appointment) =>
                      attentionCard(
                        appointment,
                        `/admin/delivery?clientId=${appointment.clientId}&appointmentId=${appointment.id}`,
                        "delivery",
                      ),
                    )}
                    {deliveriesToPrep.length > topDeliveries.length && (
                      <Link
                        className="block pt-1 text-xs text-white/50 transition hover:text-accent"
                        to="/admin/delivery"
                      >
                        + {deliveriesToPrep.length - topDeliveries.length} autre(s) à préparer
                      </Link>
                    )}
                  </div>
                ) : (
                  <p className="mt-3 text-xs leading-5 text-white/40">Rien à préparer pour l'instant.</p>
                )}
              </div>
            </div>
          </>
        )}
      </section>
    );
  }

  function renderHomePage() {
    return (
      <>
        {/* LOT "Notifications" : bandeau d'etat toujours visible (pas seulement
            tant que desactive) — sert de preuve fiable de l'etat reel, l'admin
            n'a pas a se demander si ca marche encore. */}
        {pushEffectivelyActive ? (
          <section className="bb-surface border border-emerald-300/30 bg-emerald-300/[0.06] p-5 md:p-6">
            <div className="flex items-start gap-4">
              <span className="inline-grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-emerald-300/30 bg-emerald-300/10 text-emerald-200">
                <BellRing className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold text-white">
                  Notifications activées sur cet appareil
                </h2>
                <p className="mt-1 text-sm leading-6 text-white/65">
                  Tu seras prévenu directement sur ce téléphone dès qu'un client réserve,
                  modifie ou annule un rendez-vous.
                </p>
                <button
                  className="bb-button-ghost mt-4"
                  disabled={pushTestBusy}
                  onClick={() => {
                    void handleTestPush();
                  }}
                  type="button"
                >
                  <BellRing className="mr-2 h-4 w-4" />
                  {pushTestBusy ? "Envoi..." : "Envoyer une notification test"}
                </button>
              </div>
            </div>
          </section>
        ) : (
          <section className="bb-surface border border-amber-300/30 bg-amber-300/[0.06] p-5 md:p-6">
            <div className="flex items-start gap-4">
              <span className="inline-grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-amber-300/30 bg-amber-300/10 text-amber-200">
                <BellRing className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold text-white">
                  {pushPermission === "granted"
                    ? "Notifications à réactiver sur cet appareil"
                    : "Notifications désactivées sur cet appareil"}
                </h2>
                <p className="mt-1 text-sm leading-6 text-white/65">
                  {pushPermission === "granted"
                    ? "L'autorisation est accordée mais l'abonnement côté serveur a expiré (changement d'appareil, réinstallation de l'app...). Réactivez-les pour continuer a être prévenu des réservations."
                    : "Activez-les pour être prévenu directement sur votre téléphone dès qu'un client réserve, modifie ou annule un rendez-vous."}
                </p>
                <p className="mt-2 text-xs leading-5 text-white/45">
                  Sur iPhone : ajoutez d'abord l'app à l'écran d'accueil (bouton
                  Partager &rarr; « Sur l'écran d'accueil »), ouvrez-la depuis cette
                  icône, puis activez les notifications.
                </p>
                <button
                  className="bb-button-brand mt-4"
                  disabled={pushBusy}
                  onClick={() => {
                    void handleEnablePush();
                  }}
                  type="button"
                >
                  <BellRing className="mr-2 h-4 w-4" />
                  {pushBusy ? "Activation..." : "Activer les notifications"}
                </button>
              </div>
            </div>
          </section>
        )}

        <section className="bb-surface p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="bb-eyebrow">Tableau de bord</p>
              <h2 className="mt-1 text-xl font-semibold text-white">Vue rapide</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="bb-pill border-white/10 bg-white/[0.04] text-white/55">
                v{APP_VERSION}
              </span>
              <span className="bb-pill border-emerald-300/25 bg-emerald-300/10 text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {doneThisMonth} effectué{doneThisMonth > 1 ? "s" : ""} ce mois
              </span>
              <span className="bb-pill border-accent/25 bg-accent/10 text-accentSoft">
                <Repeat className="h-3.5 w-3.5" />
                {subscriptionOverview?.summary.active ?? 0} abonné{(subscriptionOverview?.summary.active ?? 0) > 1 ? "s" : ""}
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {firstPendingRequest && (
              <Link className="bb-button-brand" to={appointmentAdminLink(firstPendingRequest)}>
                <CalendarClock className="mr-2 h-4 w-4" />
                Prochaine demande
              </Link>
            )}
            {firstUpcomingAppointment && (
              <Link className="bb-button-ghost" to={appointmentAdminLink(firstUpcomingAppointment)}>
                <Clock3 className="mr-2 h-4 w-4" />
                Prochain passage
              </Link>
            )}
            <button className="bb-button-ghost" onClick={openCreateProfile} type="button">
              <Plus className="mr-2 h-4 w-4" />
              Nouveau client
            </button>
            <button
              className="bb-button-ghost"
              disabled={exportingData}
              onClick={() => {
                void exportFullData();
              }}
              type="button"
            >
              <Download className="mr-2 h-4 w-4" />
              {exportingData ? "Export..." : "Exporter"}
            </button>
            <button
              className="bb-button-ghost"
              disabled={recapSending}
              onClick={() => {
                void sendYearRecap();
              }}
              type="button"
            >
              <Sparkles className="mr-2 h-4 w-4" />
              {recapSending ? "Envoi..." : "Envoyer le récap annuel"}
            </button>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { icon: Repeat, title: "Abonnements", value: subscriptionOverview?.summary.active ?? 0, sub: "en cours", to: "/admin/abonnements" },
              { icon: CalendarClock, title: "Agenda", value: pendingRequests.length, sub: "en attente", to: "/admin/appointments" },
              { icon: Truck, title: "Livraison", value: deliveryPendingCount, sub: "à préparer", to: "/admin/delivery" },
              { icon: Users, title: "Clients", value: clients.length, sub: "fiches", to: "/admin/clients" },
            ].map((tile) => {
              const TileIcon = tile.icon;
              return (
                <Link
                  className="bb-hover-lift group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-accent/40 hover:bg-accent/[0.06]"
                  key={tile.title}
                  to={tile.to}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-accent/20 bg-accent/[0.08] text-accent">
                    <TileIcon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="text-2xl font-semibold tabular-nums text-white">{tile.value}</span>
                      <span className="text-sm font-medium text-white/80">{tile.title}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-white/45">{tile.sub}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-white/30 transition group-hover:translate-x-1 group-hover:text-accent" />
                </Link>
              );
            })}
          </div>
        </section>

        {renderHomeAttention()}

        {/* Lanceur : acces direct a chaque section (fini le scroll infini) */}
        <section className="bb-surface p-5 md:p-6">
          <p className="bb-eyebrow">Sections</p>
          <h2 className="mt-1 text-xl font-semibold text-white">Où aller ?</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { to: adminSectionHrefs.stats, icon: BarChart3, title: "Statistiques", copy: "CA, RDV, rétention, créneaux." },
              { to: adminSectionHrefs.events, icon: Trophy, title: "Événements", copy: "Jeux, tirages et goodies." },
              { to: adminSectionHrefs.comms, icon: Mail, title: "Communication", copy: "E-mails groupés & annonces." },
              { to: adminSectionHrefs.settings, icon: Settings, title: "Réglages", copy: "Entreprise & notes de version." },
            ].map((tile) => {
              const TileIcon = tile.icon;
              return (
                <Link
                  className="bb-hover-lift group rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-accent/40 hover:bg-accent/[0.06]"
                  key={tile.title}
                  to={tile.to}
                >
                  <span className="inline-flex rounded-xl border border-accent/20 bg-accent/[0.08] p-2.5 text-accent transition group-hover:scale-110">
                    <TileIcon className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-white">{tile.title}</p>
                  <p className="mt-1 text-xs leading-5 text-white/55">{tile.copy}</p>
                </Link>
              );
            })}
          </div>
        </section>
      </>
    );
  }

  // Composer d'e-mails groupes (segments + texte libre mis en forme).
  function renderBroadcastPanel() {
    return (
      <article className="bb-surface p-5 md:p-6">
        <div className="bb-section-head">
          <div>
            <p className="bb-eyebrow">Communication</p>
            <h2 className="mt-1 text-xl font-semibold text-white">E-mail groupé</h2>
            <p className="mt-1 text-sm text-white/55">
              Envoie un message mis en forme à un segment de clients.
            </p>
          </div>
        </div>
        <div className="mt-5 grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs uppercase tracking-[0.16em] text-white/40">Destinataires</span>
              <select
                className="bb-select"
                onChange={(event) => setBroadcast((p) => ({ ...p, segment: event.target.value }))}
                value={broadcast.segment}
              >
                {BROADCAST_SEGMENTS.map((seg) => (
                  <option key={seg.value} value={seg.value}>
                    {seg.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                Objet (optionnel)
              </span>
              <input
                className="bb-input"
                onChange={(event) => setBroadcast((p) => ({ ...p, subject: event.target.value }))}
                placeholder="[Bryan Cars] ..."
                value={broadcast.subject}
              />
            </label>
          </div>
          <label className="space-y-1.5">
            <span className="text-xs uppercase tracking-[0.16em] text-white/40">Titre</span>
            <input
              className="bb-input"
              onChange={(event) => setBroadcast((p) => ({ ...p, title: event.target.value }))}
              placeholder="Le titre affiché dans l'e-mail"
              value={broadcast.title}
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs uppercase tracking-[0.16em] text-white/40">Message</span>
            <textarea
              className="bb-textarea"
              onChange={(event) => setBroadcast((p) => ({ ...p, body: event.target.value }))}
              placeholder="Ton message... (sauts de ligne conservés)"
              rows={5}
              value={broadcast.body}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                Bouton — texte (optionnel)
              </span>
              <input
                className="bb-input"
                onChange={(event) => setBroadcast((p) => ({ ...p, buttonLabel: event.target.value }))}
                placeholder="Ex: Réserver"
                value={broadcast.buttonLabel}
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                Bouton — lien
              </span>
              <input
                className="bb-input"
                onChange={(event) => setBroadcast((p) => ({ ...p, buttonUrl: event.target.value }))}
                placeholder="https://..."
                value={broadcast.buttonUrl}
              />
            </label>
          </div>
          <div>
            <button
              className="bb-button-brand"
              disabled={broadcastSending}
              onClick={() => {
                void sendBroadcast();
              }}
              type="button"
            >
              <Mail className="mr-2 h-4 w-4" />
              {broadcastSending ? "Envoi..." : "Envoyer l'e-mail groupé"}
            </button>
          </div>
        </div>
      </article>
    );
  }

  // Reglages societe (mentions sur les factures clients).
  function renderCompanySettingsPanel() {
    const fields: Array<{ key: string; label: string; placeholder: string; full?: boolean }> = [
      { key: "name", label: "Raison sociale", placeholder: "Bryan Cars" },
      { key: "legalForm", label: "Forme / statut", placeholder: "Auto-entrepreneur (EI)" },
      { key: "publisher", label: "Directeur de la publication", placeholder: "Prénom Nom" },
      { key: "address", label: "Adresse", placeholder: "12 rue ...", full: true },
      { key: "city", label: "Code postal + ville", placeholder: "71500 Louhans" },
      { key: "siret", label: "SIRET", placeholder: "123 456 789 00012" },
      {
        key: "rcs",
        label: "Immatriculation",
        placeholder: "Immatriculée au RNE / RCS Paris 807 723 614",
        full: true,
      },
      { key: "email", label: "E-mail", placeholder: "contact@..." },
      { key: "phone", label: "Téléphone", placeholder: "06 ..." },
      {
        key: "vatNote",
        label: "Mention TVA",
        placeholder: "TVA non applicable, art. 293 B du CGI",
        full: true,
      },
    ];
    return (
      <article className="bb-surface p-5 md:p-6">
        <div className="bb-section-head">
          <div>
            <p className="bb-eyebrow">Société</p>
            <h2 className="mt-1 text-xl font-semibold text-white">Société & mentions légales</h2>
            <p className="mt-1 text-sm text-white/55">
              Ces informations alimentent les factures ET les pages légales (mentions
              légales, confidentialité). Au passage en SARL : mettez à jour « Forme /
              statut » (ex. « SARL au capital de 5 000 € ») et « Immatriculation ».
            </p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {fields.map((field) => (
            <label className={cn("space-y-1.5", field.full && "sm:col-span-2")} key={field.key}>
              <span className="text-xs uppercase tracking-[0.16em] text-white/40">{field.label}</span>
              <input
                className="bb-input"
                onChange={(event) =>
                  setCompanySettings((prev) => ({ ...prev, [field.key]: event.target.value }))
                }
                placeholder={field.placeholder}
                value={companySettings[field.key] ?? ""}
              />
            </label>
          ))}
        </div>
        <div className="mt-4">
          <button
            className="bb-button-brand"
            disabled={companySaving}
            onClick={() => {
              void saveCompanySettings();
            }}
            type="button"
          >
            {companySaving ? "Enregistrement..." : "Enregistrer"}
          </button>
        </div>
      </article>
    );
  }

  // Tableau de bord statistiques (par mois).
  function renderStatsPanel() {
    const MONTHS = [
      "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
      "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
    ];
    const s = statsData;
    const euro = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} €`;
    const tiles = s
      ? [
          { label: "CA encaissé", value: euro(s.revenueCents), sub: `${s.payments} paiement(s)` },
          { label: "RDV effectués", value: String(s.appointments.done), sub: `sur ${s.appointmentsTotal} RDV` },
          { label: "En attente", value: String(s.appointments.requested), sub: "à traiter" },
          { label: "Confirmés", value: String(s.appointments.confirmed), sub: "à faire" },
          { label: "Annulés", value: String(s.appointments.cancelled), sub: "ce mois" },
          { label: "Panier moyen", value: euro(s.payments > 0 ? Math.round(s.revenueCents / s.payments) : 0), sub: "sur paiements encaissés" },
          { label: "Abonnés", value: String(s.activeSubscriptions), sub: `${euro(s.monthlyRecurringCents)} par mois` },
          { label: "BC'Coins distribués", value: String(s.bcDistributed), sub: "ce mois" },
          { label: "Nouveaux clients", value: String(s.newClients), sub: "ce mois" },
        ]
      : [];
    return (
      <section className="bb-surface p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="bb-eyebrow">Statistiques</p>
            <h2 className="mt-1 text-xl font-semibold text-white">
              {MONTHS[statsMonth]} {statsYear}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              className="bb-button-ghost h-10 w-10 rounded-full px-0"
              onClick={() => shiftStatsMonth(-1)}
              type="button"
              aria-label="Mois précédent"
            >
              <ArrowRight className="h-4 w-4 rotate-180" />
            </button>
            <button
              className="bb-button-ghost h-10 w-10 rounded-full px-0"
              onClick={() => shiftStatsMonth(1)}
              type="button"
              aria-label="Mois suivant"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map((tile) => (
            <div
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
              key={tile.label}
            >
              <p className="text-2xl font-semibold tabular-nums text-white">{tile.value}</p>
              <p className="mt-1 text-sm font-medium text-white/80">{tile.label}</p>
              <p className="mt-0.5 text-xs text-white/45">{tile.sub}</p>
            </div>
          ))}
        </div>

        {s && (
          <p className="mt-4 text-xs text-white/45">
            Total : {s.totalClients} client(s) · {s.totalFounders} fondateur(s) · {s.activeEvents}{" "}
            événement(s) actif(s)
          </p>
        )}
      </section>
    );
  }

  // Analytics: funnel inscription, cohortes de retention, heatmap creneaux.
  function renderAnalyticsPanel() {
    if (!analytics) return null;
    const a = analytics;
    const cohort = (label: string, c: AdminRetentionCohort) => (
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-sm font-semibold text-white">{label}</p>
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-white/60">
          <span>Total : <b className="text-white/85">{c.total}</b></span>
          <span>Déjà venus : <b className="text-white/85">{c.withVisit}</b></span>
          <span>Actifs 90j : <b className="text-white/85">{c.active90}</b></span>
          <span>Fidèles (2+) : <b className="text-white/85">{c.repeat}</b></span>
        </div>
      </div>
    );
    const WD = [
      { i: 1, l: "Lun" }, { i: 2, l: "Mar" }, { i: 3, l: "Mer" }, { i: 4, l: "Jeu" },
      { i: 5, l: "Ven" }, { i: 6, l: "Sam" }, { i: 0, l: "Dim" },
    ];
    const maxHeat = Math.max(1, ...Object.values(a.heatmap));
    const cell = (wd: number, slot: "morning" | "afternoon") => {
      const n = a.heatmap[`${wd}-${slot}`] || 0;
      const alpha = n === 0 ? 0 : 0.12 + 0.6 * (n / maxHeat);
      return (
        <div
          className="grid h-9 place-items-center rounded-lg border border-white/8 text-xs font-semibold text-white/85"
          key={`${wd}-${slot}`}
          style={{ background: `rgb(var(--bb-accent-rgb)/${alpha})` }}
          title={`${n} RDV`}
        >
          {n || ""}
        </div>
      );
    };
    return (
      <article className="bb-surface p-5 md:p-6">
        <div className="bb-section-head">
          <div>
            <p className="bb-eyebrow">Analytics</p>
            <h2 className="mt-1 text-xl font-semibold text-white">Données & rétention</h2>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-white/40">Inscriptions</p>
            <p className="mt-2 text-2xl font-semibold text-white">{a.funnel.rate}%</p>
            <p className="mt-0.5 text-xs text-white/45">
              {a.funnel.used}/{a.funnel.requested} codes utilisés -&gt; comptes créés
            </p>
          </div>
          {cohort("Particuliers", a.retention.bbx)}
          {cohort("Abonnés et fondateurs", a.retention.founders)}
        </div>

        <p className="mt-5 text-xs uppercase tracking-[0.16em] text-white/40">
          Créneaux demandés (180 j)
        </p>
        <div className="mt-3 grid grid-cols-[auto_1fr_1fr] items-center gap-2">
          <span />
          <span className="text-center text-xs text-white/45">Matin</span>
          <span className="text-center text-xs text-white/45">Après-midi</span>
          {WD.map((d) => (
            <React.Fragment key={d.i}>
              <span className="text-xs text-white/55">{d.l}</span>
              {cell(d.i, "morning")}
              {cell(d.i, "afternoon")}
            </React.Fragment>
          ))}
        </div>
      </article>
    );
  }

  // Notes de version (changelog) consultables par l'admin.
  function renderPatchNotesPanel() {
    return (
      <article className="bb-surface p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="bb-eyebrow">Notes de version</p>
            <h2 className="mt-1 text-xl font-semibold text-white">Où en est l&apos;appli</h2>
          </div>
          <span className="bb-pill border-accent/30 bg-accent/10 text-accentSoft">
            Version actuelle v{APP_VERSION}
          </span>
        </div>

        <div className="mt-5 space-y-3">
          {PATCH_NOTES.map((note, index) => (
            <div
              className={cn(
                "rounded-[20px] border p-4",
                index === 0
                  ? "border-accent/30 bg-accent/[0.06]"
                  : "border-white/10 bg-white/[0.03]",
              )}
              key={note.version}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-semibold text-white">v{note.version}</span>
                {index === 0 && (
                  <span className="bb-pill border-emerald-300/25 bg-emerald-300/10 text-emerald-200">
                    Dernière
                  </span>
                )}
                <span className="text-xs text-white/40">{note.date}</span>
              </div>
              <p className="mt-1 text-sm font-medium text-white/85">{note.title}</p>
              <ul className="mt-2 space-y-1.5">
                {note.changes.map((change, i) => (
                  <li className="flex gap-2 text-sm leading-6 text-white/65" key={i}>
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70" />
                    <span>{change}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </article>
    );
  }

  function renderAppointmentsPage() {
    const visiblePendingRequests = pendingRequests.slice(0, 4);
    const remainingPendingRequests = Math.max(
      pendingRequests.length - visiblePendingRequests.length,
      0,
    );
    return (
      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.08fr)_minmax(360px,0.92fr)]">
          {/* Etape par etape sur mobile : la liste disparait quand un RDV est
              selectionne (le panneau prend le relais avec un bouton retour). */}
          <div className={cn("order-2 space-y-4 xl:order-none", selectedAppointment && "hidden xl:block")}>
            {/* ── Inbox prioritaire ── */}
            <article className="bb-surface p-6">
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <p className="bb-eyebrow flex items-center gap-2">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-[linear-gradient(135deg,var(--bb-accent),var(--bb-accent-strong))] text-[10px] font-extrabold normal-nums text-[color:var(--bb-button-ink)]">
                        1
                      </span>
                      Étape 1
                    </p>
                    <h2 className="bb-display mt-2 text-2xl font-semibold text-white">
                      Choisir un rendez-vous
                    </h2>
                  </div>

                  <div className="admin-agenda-metrics grid grid-cols-2 gap-3">
                    <button
                      className="bb-metric text-left transition duration-200 hover:border-amber-300/30"
                      onClick={() => {
                        setFullListOpen(true);
                        (pendingRef.current ?? appointmentListRef.current)?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }}
                      type="button"
                    >
                      <span className="mb-3 inline-grid h-9 w-9 place-items-center rounded-xl border border-amber-300/25 bg-amber-300/10 text-amber-200">
                        <Inbox className="h-4 w-4" />
                      </span>
                      <p className="text-xs uppercase tracking-[0.16em] text-white/35">
                        En attente
                      </p>
                      <p className="mt-2 text-2xl font-semibold tabular-nums text-white">
                        {pendingRequests.length}
                      </p>
                    </button>
                    <div className="bb-metric">
                      <span className="mb-3 inline-grid h-9 w-9 place-items-center rounded-xl border border-sky-300/25 bg-sky-300/10 text-sky-200">
                        <CalendarClock className="h-4 w-4" />
                      </span>
                      <p className="text-xs uppercase tracking-[0.16em] text-white/35">
                        Visibles
                      </p>
                      <p className="mt-2 text-2xl font-semibold tabular-nums text-white">
                        {filteredAgendaAppointments.length}
                      </p>
                    </div>
                  </div>
                </div>

                {globalAppointmentsLoading ? (
                  <div className="bb-surface flex items-center gap-3 px-5 py-4 text-sm text-white/65">
                    <Loader2 className="h-4 w-4 animate-spin text-accent" />
                    Chargement des rendez-vous...
                  </div>
                ) : boardTab === "agenda" && pendingRequests.length > 0 ? (
                  <div ref={pendingRef} className="scroll-mt-4 rounded-[18px] border border-amber-300/20 bg-amber-300/[0.06] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="inline-grid h-10 w-10 place-items-center rounded-xl border border-amber-300/25 bg-amber-300/10 text-amber-200">
                          <Inbox className="h-5 w-5" />
                        </span>
                        <div>
                          <p className="bb-eyebrow">Priorité</p>
                          <h3 className="bb-display mt-1 text-xl font-semibold text-white">
                            Demandes en attente
                          </h3>
                        </div>
                      </div>
                      <div className="bb-pill border-amber-300/25 bg-amber-300/10 text-amber-100">
                        {pendingRequests.length} à traiter
                      </div>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-white/55">
                      Ouvrez un dossier pour le traiter dans la colonne de droite.
                    </p>

                    <div className="mt-5 space-y-3">
                      {visiblePendingRequests.map((appointment, idx) => {
                        const active = appointment.id === selectedAppointmentId;
                        return (
                          <button
                            className={cn(
                              "bb-hover-lift group w-full rounded-[18px] border p-4 text-left transition duration-200",
                              active
                                ? "border-accent/45 bg-accent/10 shadow-[0_18px_48px_rgb(var(--bb-accent-rgb)/0.12)]"
                                : "border-white/10 bg-black/20 hover:border-amber-300/20",
                              `bb-rise bb-rise-${Math.min(idx + 2, 4)}`,
                            )}
                            key={appointment.id}
                            onClick={() => focusAppointment(appointment)}
                            type="button"
                          >
                            <div className="flex items-start gap-3">
                              {/* Pastille date — meme signature que le portail client */}
                              <span
                                className={cn(
                                  "flex w-[52px] shrink-0 flex-col items-center justify-center rounded-2xl border px-1 py-2 text-center",
                                  active
                                    ? "border-accent/45 bg-accent/15"
                                    : "border-accent/25 bg-accent/[0.08]",
                                )}
                              >
                                <span className="bb-display text-lg font-extrabold leading-none text-white">
                                  {dateBlockParts(appointment.date).day}
                                </span>
                                <span className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-accent">
                                  {dateBlockParts(appointment.date).month}
                                </span>
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="text-base font-semibold text-white">
                                    {appointment.clientName || "Client"}
                                  </h4>
                                  <div className="bb-pill border-amber-300/25 bg-amber-300/10 text-amber-100">
                                    {slotLabel(appointmentSlot(appointment))}
                                  </div>
{(appointment.includedPlanName || appointment.eveDropOff) && (<div className="bb-pill border-accent/30 bg-accent/10 text-accentSoft">{[appointment.includedPlanName, appointment.eveDropOff && "dépôt la veille"].filter(Boolean).join(", ")}</div>)}
                                </div>
                                <p className="mt-1 text-sm text-white/55">
                                  {formatDateFR(appointment.date)} &middot;{" "}
                                  {slotWindowLabel(appointmentSlot(appointment))} &middot;{" "}
                                  {formatTimeHHMM(appointment.time)}
                                </p>
                                <p className="mt-1 text-sm text-white/45">
                                  {appointment.vehicleModel || "Véhicule non renseigné"}
                                </p>
                                {appointment.goodies && appointment.goodies.length > 0 && (
                                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/12 px-3 py-1 text-xs font-semibold text-accent">
                                    <Gift className="h-3.5 w-3.5" />
                                    Lot à remettre : {appointment.goodies.join(", ")}
                                  </p>
                                )}
                              </div>
                              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-white/30 transition group-hover:translate-x-1 group-hover:text-accent" />
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {remainingPendingRequests > 0 && (
                      <p className="mt-4 text-sm text-white/55">
                        {remainingPendingRequests} autre(s) demande(s) restent visibles dans la liste complète ci-dessous.
                      </p>
                    )}
                  </div>
                ) : boardTab === "agenda" ? (
                  <div className="flex flex-col items-center gap-3 rounded-[18px] border border-emerald-300/20 bg-emerald-300/[0.05] p-8 text-center">
                    <span className="inline-grid h-12 w-12 place-items-center rounded-2xl border border-emerald-300/25 bg-emerald-300/10 text-emerald-200">
                      <CheckCircle2 className="h-6 w-6" />
                    </span>
                    <div>
                      <p className="text-base font-semibold text-white">
                        Rien en attente pour le moment
                      </p>
                      <p className="mt-1 text-sm leading-6 text-white/55">
                        La liste ci-dessous contient maintenant uniquement le planning à suivre.
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            </article>

            {/* ── Liste complete par jour ── */}
            <section className="bb-surface p-6" ref={appointmentListRef}>
              {/* En-tete cliquable : la liste complete se deplie a la demande. */}
              <button
                className="flex w-full flex-wrap items-center justify-between gap-3 text-left"
                onClick={() => setFullListOpen((open) => !open)}
                type="button"
              >
                <div>
                  <p className="bb-eyebrow">Liste complète</p>
                  <h3 className="bb-display mt-2 text-xl font-semibold text-white">
                    {boardTab === "agenda" ? "Rendez-vous en attente" : "Rendez-vous confirmés"}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <div className="bb-pill border-white/12 bg-white/[0.04] text-white/70">
                    {filteredAgendaAppointments.length} résultat(s)
                  </div>
                  <span className="bb-icon-btn h-9 w-9">
                    <ArrowRight
                      className={cn(
                        "h-4 w-4 transition-transform duration-200",
                        fullListOpen ? "-rotate-90" : "rotate-90",
                      )}
                    />
                  </span>
                </div>
              </button>

              {fullListOpen && (
              <>
              <div className="mt-5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
                  <input
                    className="bb-input pl-11"
                    onChange={(event) => setAppointmentQuery(event.target.value)}
                    placeholder="Client, véhicule, note, date..."
                    value={appointmentQuery}
                  />
                </div>

              </div>

              <div className="mt-6 space-y-6">
                {globalAppointmentsLoading ? (
                  <div className="bb-surface flex items-center gap-3 px-5 py-4 text-sm text-white/65">
                    <Loader2 className="h-4 w-4 animate-spin text-accent" />
                    Chargement de l'agenda...
                  </div>
                ) : agendaSections.length === 0 ? (
                  <div className="flex flex-col items-center gap-3 rounded-[18px] border border-white/10 bg-black/20 p-8 text-center">
                    <span className="inline-grid h-12 w-12 place-items-center rounded-2xl border border-white/12 bg-white/[0.04] text-white/40">
                      <CalendarClock className="h-6 w-6" />
                    </span>
                    <div>
                      <p className="text-base font-semibold text-white">
                        {boardTab === "agenda" ? "Aucune demande en attente" : "Aucun rendez-vous confirmé"}
                      </p>
                      <p className="mt-1 max-w-xs text-sm leading-6 text-white/55">
                        {boardTab === "agenda"
                          ? "Toutes les demandes ont été traitées ou annulées."
                          : "Confirmez un rendez-vous depuis l'onglet Agenda pour le retrouver ici."}
                      </p>
                    </div>
                  </div>
                ) : (
                  agendaSections.map((section) => (
                    <div key={section.date}>
                      <div className="mb-3 flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="bb-eyebrow">Jour</p>
                          <h4 className="bb-display mt-1 text-lg font-semibold capitalize text-white">
                            {formatDateFR(section.date, { weekday: "long" })}
                          </h4>
                        </div>
                        <div className="bb-pill border-white/12 bg-white/[0.04] text-white/55">
                          {section.items.length} rdv
                        </div>
                      </div>

                      <div className="space-y-3">
                        {section.items.map((appointment, idx) => {
                          const active = appointment.id === selectedAppointmentId;
                          const highlighted = appointment.id === highlightAppointmentId;
                          const statusTints: Record<string, string> = {
                            requested: "border-amber-300/25 bg-amber-300/10 text-amber-200",
                            confirmed: "border-sky-300/25 bg-sky-300/10 text-sky-200",
                            done: "border-emerald-300/25 bg-emerald-300/10 text-emerald-200",
                            cancelled: "border-rose-300/25 bg-rose-300/10 text-rose-200",
                          };
                          const iconTint = statusTints[appointment.status] ?? "border-white/12 bg-white/[0.04] text-white/50";

                          return (
                            <div key={appointment.id} className="space-y-2">
                            <button
                              className={cn(
                                "bb-hover-lift group w-full rounded-[22px] border p-4 text-left transition duration-200",
                                active
                                  ? "border-accent/45 bg-accent/10 shadow-[0_18px_48px_rgb(var(--bb-accent-rgb)/0.12)]"
                                  : "border-white/10 bg-black/20 hover:border-white/20",
                                highlighted && "ring-1 ring-accent/40",
                                `bb-rise bb-rise-${Math.min(idx + 2, 4)}`,
                              )}
                              onClick={() => focusAppointment(appointment)}
                              type="button"
                            >
                              <div className="flex items-start gap-3">
                                <span className={cn("mt-0.5 inline-grid h-9 w-9 shrink-0 place-items-center rounded-xl border", iconTint)}>
                                  <CalendarClock className="h-4 w-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="text-base font-semibold text-white">
                                      {appointment.clientName || "Client"}
                                    </h4>
                                    <div
                                      className={cn(
                                        "bb-pill",
                                        appointmentStatusClasses(appointment.status),
                                      )}
                                    >
                                      {appointmentStatusLabel(appointment.status)}
                                    </div>
{(appointment.includedPlanName || appointment.eveDropOff) && (<div className="bb-pill border-accent/30 bg-accent/10 text-accentSoft">{[appointment.includedPlanName, appointment.eveDropOff && "dépôt la veille"].filter(Boolean).join(", ")}</div>)}
                                    <div className="bb-pill border-white/12 bg-white/[0.04] text-white/60">
                                      {slotLabel(appointmentSlot(appointment))}
                                    </div>
                                  </div>
                                  <p className="mt-1 text-sm text-white/55">
                                    {slotWindowLabel(appointmentSlot(appointment))} &middot;{" "}
                                    {formatTimeHHMM(appointment.time)}
                                  </p>
                                  <p className="mt-1 text-sm text-white/40">
                                    {appointment.vehicleModel || "Véhicule"}
                                  </p>
                                  {(appointment.adminNote || appointment.clientNote) && (
                                    <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
                                      {previewText(
                                        appointment.adminNote || appointment.clientNote,
                                        "",
                                      )}
                                    </p>
                                  )}
                                  {appointment.goodies && appointment.goodies.length > 0 && (
                                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/12 px-3 py-1 text-xs font-semibold text-accent">
                                      <Gift className="h-3.5 w-3.5" />
                                      Lot à remettre : {appointment.goodies.join(", ")}
                                    </p>
                                  )}
                                </div>
                                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-white/30 transition group-hover:translate-x-1 group-hover:text-accent" />
                              </div>
                            </button>
                            {/* LOT "RDV plus rapides" : action rapide sans ouvrir le panneau */}
                            {(appointment.status === "requested" ||
                              appointment.status === "confirmed") && (
                              <div className="flex justify-end">
                                {appointment.status === "requested" ? (
                                  <button
                                    className="bb-button-ghost px-3 py-1.5 text-xs"
                                    onClick={() => focusAppointment(appointment)}
                                    type="button"
                                  >
                                    <Coins className="mr-1.5 h-3.5 w-3.5" />
                                    Fixer le tarif
                                  </button>
                                ) : (
                                  <button
                                    className="bb-button-ghost px-3 py-1.5 text-xs"
                                    disabled={busyAction}
                                    onClick={() => {
                                      if (window.confirm("Marquer ce rendez-vous comme effectué ?")) {
                                        void changeStatus(appointment.id, "done");
                                      }
                                    }}
                                    type="button"
                                  >
                                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                    Marquer effectué
                                  </button>
                                )}
                              </div>
                            )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
              </>
              )}
            </section>
          </div>

          {/* ── Panneau de traitement ── */}
          <aside
            className={cn(
              "order-1 xl:sticky xl:top-6 xl:order-none xl:self-start",
              !selectedAppointment && "hidden xl:block",
            )}
          >
            <article
              className={cn(
                "bb-surface self-start p-6",
                selectedAppointment && "border-accent/30 shadow-[0_18px_48px_rgb(var(--bb-accent-rgb)/0.1)]",
              )}
              ref={appointmentWorkspaceRef}
            >
              {/* Navigation rapide : retour a la liste (mobile) + RDV precedent/suivant */}
              {selectedAppointment && (
                <div className="mb-4 flex items-center justify-between gap-2">
                  <button
                    className="bb-button-ghost px-3 py-2 text-xs xl:hidden"
                    onClick={() => setSelectedAppointmentId(null)}
                    type="button"
                  >
                    <ArrowRight className="mr-1.5 h-3.5 w-3.5 rotate-180" />
                    Liste
                  </button>
                  <div className="ml-auto flex items-center gap-1.5">
                    {(() => {
                      const idx = boardAppointments.findIndex(
                        (appointment) => appointment.id === selectedAppointment.id,
                      );
                      return (
                        <>
                          <button
                            aria-label="Rendez-vous précédent"
                            className="bb-icon-btn h-9 w-9"
                            disabled={idx <= 0}
                            onClick={() =>
                              setSelectedAppointmentId(boardAppointments[idx - 1]?.id ?? null)
                            }
                            type="button"
                          >
                            <ArrowRight className="h-4 w-4 rotate-180" />
                          </button>
                          <span className="text-xs font-semibold tabular-nums text-white/45">
                            {idx + 1}/{boardAppointments.length}
                          </span>
                          <button
                            aria-label="Rendez-vous suivant"
                            className="bb-icon-btn h-9 w-9"
                            disabled={idx < 0 || idx >= boardAppointments.length - 1}
                            onClick={() =>
                              setSelectedAppointmentId(boardAppointments[idx + 1]?.id ?? null)
                            }
                            type="button"
                          >
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}
              <div className="bb-section-head">
                <div>
                  <p className="bb-eyebrow flex items-center gap-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-[linear-gradient(135deg,var(--bb-accent),var(--bb-accent-strong))] text-[10px] font-extrabold normal-nums text-[color:var(--bb-button-ink)]">
                      2
                    </span>
                    Étape 2
                  </p>
                  <h2 className="bb-display mt-2 text-2xl font-semibold text-white">
                    Traiter ce rendez-vous
                  </h2>
                </div>
                {selectedAppointment && (
                  <div
                    className={cn(
                      "bb-pill",
                      appointmentStatusClasses(selectedAppointment.status),
                    )}
                  >
                    {appointmentStatusLabel(selectedAppointment.status)}
                  </div>
                )}
              </div>

              {selectedAppointment &&
                selectedOnBoard &&
                selectedAppointment.goodies &&
                selectedAppointment.goodies.length > 0 && (
                  <div className="mt-5 flex items-start gap-3 rounded-[18px] border border-accent/45 bg-accent/12 p-4 shadow-[0_0_36px_rgb(var(--bb-accent-rgb)/0.15)]">
                    <span className="mt-0.5 inline-grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-accent/45 bg-accent/15 text-accent">
                      <Gift className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-accent">
                        Lot(s) à remettre sur ce rendez-vous
                      </p>
                      <p className="mt-1 text-sm leading-6 text-white/80">
                        {selectedAppointment.goodies.join(", ")}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-white/45">
                        A donner au client lors de ce passage. Le passage en « Effectué » validé la remise.
                      </p>
                    </div>
                  </div>
                )}

              {!selectedAppointment || !selectedOnBoard ? (
                <div className="mt-6 flex flex-col items-center gap-3 rounded-[18px] border border-white/10 bg-white/[0.03] p-8 text-center">
                  <span className="inline-grid h-12 w-12 place-items-center rounded-2xl border border-white/12 bg-white/[0.04] text-white/35">
                    <CalendarClock className="h-6 w-6" />
                  </span>
                  <div>
                    <p className="text-base font-semibold text-white">Aucun rendez-vous sélectionné</p>
                    <p className="mt-1 text-sm leading-6 text-white/55">
                      {boardTab === "agenda"
                        ? "Choisissez une demande en attente à gauche."
                        : "Choisissez un rendez-vous confirmé à gauche pour le traiter."}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Resume + actions rapides */}
                  <div className="mt-6 rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="bb-eyebrow">Résumé</p>
                        <h3 className="bb-display mt-2 text-2xl font-semibold text-white">
                          {selectedAppointment.clientName || "Client"}
                        </h3>
                        <p className="mt-2 text-sm text-white/55">
                          {formatDateFR(selectedAppointment.date)} &middot; {slotLabel(
                            appointmentSlot(selectedAppointment),
                          )}{" "}
                          {slotWindowLabel(appointmentSlot(selectedAppointment))} &middot;{" "}
                          {formatTimeHHMM(selectedAppointment.time)}
                        </p>
                        {/* A domicile : l'adresse du client, mise en avant pour
                            savoir immediatement ou se rendre. */}
                        {selectedAppointment.location === "domicile" &&
                          (() => {
                            const appointmentClient = clients.find(
                              (clientRow) => clientRow.id === selectedAppointment.clientId,
                            );
                            const address = [
                              appointmentClient?.addressLine1,
                              appointmentClient?.addressLine2,
                              appointmentClient?.postalCode,
                              appointmentClient?.city,
                            ]
                              .filter(Boolean)
                              .join(", ");
                            return (
                              <a
                                className="mt-3 inline-flex items-start gap-2 rounded-2xl border border-sky-300/25 bg-sky-300/10 px-3 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-300/20"
                                href={
                                  address
                                    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
                                    : undefined
                                }
                                rel="noreferrer"
                                target="_blank"
                              >
                                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                                {address || "Adresse non renseignée — voir la fiche client"}
                              </a>
                            );
                          })()}
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <div className="bb-pill border-white/12 bg-white/[0.04] text-white/70">
                          {slotLabel(appointmentSlot(selectedAppointment))}
                        </div>
{(selectedAppointment.includedPlanName || selectedAppointment.eveDropOff) && (<div className="bb-pill border-accent/30 bg-accent/10 text-accentSoft">{[selectedAppointment.includedPlanName, selectedAppointment.eveDropOff && "dépôt la veille"].filter(Boolean).join(", ")}</div>)}
                      </div>
                    </div>

                    {(selectedAppointment.status === "requested" ||
                      selectedAppointment.status === "confirmed") && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          className="bb-button-ghost px-3 py-2"
                          onClick={() => downloadIcs(adminCalendarEvent(selectedAppointment))}
                          type="button"
                        >
                          <CalendarPlus className="mr-2 h-4 w-4" />
                          Ajouter à l&apos;agenda
                        </button>
                        <a
                          className="bb-button-ghost px-3 py-2"
                          href={googleCalendarUrl(adminCalendarEvent(selectedAppointment))}
                          rel="noreferrer"
                          target="_blank"
                        >
                          Google
                        </a>
                      </div>
                    )}

                    {selectedAppointmentActions && (
                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        {!(
                          selectedAppointment.status === "requested" &&
                          selectedAppointment.priceStatus !== "not_required"
                        ) && (
                          <button
                            className={selectedAppointmentActions.primary.className}
                            disabled={
                              busyAction || selectedAppointmentActions.primary.disabled
                            }
                            onClick={() => {
                              if (selectedAppointmentActions.primary.disabled) return;
                              void changeStatus(
                                selectedAppointment.id,
                                selectedAppointmentActions.primary.nextStatus,
                              );
                            }}
                            type="button"
                          >
                            <selectedAppointmentActions.primary.icon className="mr-2 h-4 w-4" />
                            {selectedAppointmentActions.primary.label}
                          </button>
                        )}
                        <button
                          className={selectedAppointmentActions.secondary.className}
                          disabled={
                            busyAction || selectedAppointmentActions.secondary.disabled
                          }
                          onClick={() => {
                            if (selectedAppointmentActions.secondary.disabled) return;
                            void changeStatus(
                              selectedAppointment.id,
                              selectedAppointmentActions.secondary.nextStatus,
                            );
                          }}
                          type="button"
                        >
                          <selectedAppointmentActions.secondary.icon className="mr-2 h-4 w-4" />
                          {selectedAppointmentActions.secondary.label}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Demande client */}
                  <div className="mt-4 rounded-[18px] border border-accent/18 bg-[linear-gradient(180deg,rgb(var(--bb-accent-rgb)/0.08),rgba(255,255,255,0.02))] p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="inline-grid h-9 w-9 place-items-center rounded-xl border border-accent/25 bg-accent/10 text-accentSoft">
                          <Inbox className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="bb-eyebrow">Demande client</p>
                          <h3 className="bb-display mt-1 text-lg font-semibold text-white">
                            À lire avant validation
                          </h3>
                        </div>
                      </div>
                      <div className="bb-pill border-white/12 bg-white/[0.04] text-white/70">
                        {clientRequestPhotos.length} photo
                        {clientRequestPhotos.length > 1 ? "s" : ""} client
                      </div>
                    </div>

                    <div className="mt-5 grid gap-3">
                      <div className="rounded-[22px] border border-white/10 bg-black/20 p-4">
                        <p className="bb-eyebrow mb-2">Commentaire client</p>
                        <p className="text-sm leading-6 text-white/70">
                          {selectedAppointment.clientNote || "Aucun commentaire client."}
                        </p>
                      </div>

                      <div className="rounded-[22px] border border-white/10 bg-black/20 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <p className="bb-eyebrow">Photos envoyées à la demande</p>
                          {photosLoading && (
                            <Loader2 className="h-4 w-4 animate-spin text-accent" />
                          )}
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                          {!photosLoading && clientRequestPhotos.length === 0 && (
                            <div className="sm:col-span-3 flex flex-col items-center gap-2 rounded-[20px] border border-dashed border-white/10 bg-black/15 px-4 py-6 text-center">
                              <Camera className="h-5 w-5 text-white/25" />
                              <p className="text-sm text-white/40">Aucune photo client jointe à cette demande.</p>
                            </div>
                          )}

                          {clientRequestPhotos.map((photo) => (
                            <div className="space-y-2" key={photo.id}>
                              <button
                                className="block overflow-hidden rounded-[22px] border border-white/10 bg-black/30"
                                onClick={() =>
                                  openLightbox(
                                    clientRequestPhotos.map((entry) => ({
                                      id: `request-${entry.id}`,
                                      url: entry.url,
                                      label: entry.caption,
                                    })),
                                    photo.url,
                                  )
                                }
                                type="button"
                              >
                                <img
                                  alt={photo.caption || "Photo client"}
                                  className="h-28 w-full object-cover transition duration-300 hover:scale-[1.04]"
                                  src={photo.url}
                                />
                              </button>
                              <p className="min-w-0 text-xs text-white/45">
                                {photo.caption || "Photo envoyée par le client"}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {selectedAppointment.status === "requested" && (
                  <div className="mt-4 rounded-[18px] border border-accent/20 bg-[linear-gradient(180deg,rgb(var(--bb-accent-rgb)/0.08),rgba(255,255,255,0.02))] p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div>
                        <p className="bb-eyebrow">Tarif à valider</p>
                        <h3 className="bb-display mt-2 text-xl font-semibold text-white">
                          {selectedAppointment.priceStatus === "waiting_photos"
                            ? "Photos demandées"
                            : selectedAppointment.priceStatus === "waiting_client_approval"
                              ? "En attente accord client"
                              : selectedAppointment.priceStatus === "waiting_payment"
                                ? "En attente du paiement client"
                                : selectedAppointment.priceStatus === "approved"
                                  ? selectedAppointment.amountPaidCents > 0
                                    ? "Paiement reçu, rendez-vous confirmé"
                                    : "Tarif validé"
                                  : "Contrôle admin requis"}
                        </h3>
                        <p className="mt-2 text-sm leading-6 text-white/62">
                          {`${selectedAppointment.serviceItems.length || 1} prestation${selectedAppointment.serviceItems.length > 1 ? "s" : ""} sélectionnée${selectedAppointment.serviceItems.length > 1 ? "s" : ""}.`}
                          {selectedAppointment.approvedPriceCents != null
                            ? ` Tarif validé: ${formatMoneyCents(selectedAppointment.approvedPriceCents)}.`
                            : " Vous pouvez fixer le prix exact ou demander des photos."}
                        </p>
                      </div>
                      <div className="bb-pill border-white/12 bg-white/[0.04] text-white/75">
                        {selectedAppointment.amountPaidCents > 0
                          ? `${formatMoneyCents(selectedAppointment.amountPaidCents)} payé`
                          : "Paiement à venir"}
                      </div>
                    </div>

                    {selectedAppointment.serviceItems.length > 0 && (
                      <div className="mt-5 rounded-[22px] border border-white/10 bg-black/20 p-4">
                        <p className="text-xs font-black uppercase tracking-[0.16em] text-accentSoft">Panier du client</p>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {selectedAppointment.serviceItems.map((service) => (
                            <p className="flex items-start gap-2 text-sm leading-5 text-white/75" key={service.key}>
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                              {service.label}
                            </p>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-4 grid gap-3 md:grid-cols-[0.8fr_1.2fr]">
                      <label className="space-y-2">
                        <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                          Prix total du devis (€)
                        </span>
                        <input
                          className="bb-input"
                          min={1}
                          onChange={(event) =>
                            setCustomPriceDrafts((current) => ({
                              ...current,
                              [selectedAppointment.id]: event.target.value,
                            }))
                          }
                          placeholder="Ex : 450,00"
                          step="0.01"
                          type="number"
                          value={customPriceDrafts[selectedAppointment.id] ?? ""}
                        />
                      </label>
                      <label className="space-y-2">
                        <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                          Message demande photos
                        </span>
                        <input
                          className="bb-input"
                          onChange={(event) =>
                            setPhotoRequestDrafts((current) => ({
                              ...current,
                              [selectedAppointment.id]: event.target.value,
                            }))
                          }
                          placeholder="Merci d'ajouter des photos de l'intérieur et de l'extérieur."
                          value={photoRequestDrafts[selectedAppointment.id] ?? ""}
                        />
                      </label>
                    </div>

                    <label className="mt-4 block space-y-2">
                      <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                        Commentaire / justification du tarif
                      </span>
                      <textarea
                        className="bb-textarea"
                        onChange={(event) =>
                          setPriceCommentDrafts((current) => ({
                            ...current,
                            [selectedAppointment.id]: event.target.value,
                          }))
                        }
                        placeholder="Explique au client pourquoi ce tarif (état du véhicule, prestation...)"
                        value={priceCommentDrafts[selectedAppointment.id] ?? ""}
                      />
                    </label>
                    {selectedAppointment.priceComment && (
                      <p className="mt-2 text-xs text-white/45">
                        Note enregistrée: {selectedAppointment.priceComment}
                      </p>
                    )}

                    {/* Récapitulatif du tarif avant envoi au client. */}
                    {pendingPriceConfirm === selectedAppointment.id ? (
                      <div className="mt-5 rounded-2xl border border-accent/35 bg-accent/[0.08] p-4">
                        <p className="text-sm font-semibold text-white">Confirmer le tarif</p>
                        <p className="mt-1 text-sm leading-6 text-white/65">
                          Le client devra payer{" "}
                          <span className="font-semibold text-accent">
                            {formatMoneyCents(plannedPriceCentsFor(selectedAppointment))}
                          </span>{" "}
                          pour finaliser et confirmer ce rendez-vous.
                        </p>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          <button
                            className="bb-button-brand justify-center"
                            disabled={busyAction}
                            onClick={() => {
                              setPendingPriceConfirm(null);
                              void changeStatus(selectedAppointment.id, "confirmed");
                            }}
                            type="button"
                          >
                            <CheckCircle2 className="mr-2 h-4 w-4" />
                            {`Valider ${formatMoneyCents(plannedPriceCentsFor(selectedAppointment))}`}
                          </button>
                          <button
                            className="bb-button-ghost justify-center"
                            disabled={busyAction}
                            onClick={() => setPendingPriceConfirm(null)}
                            type="button"
                          >
                            Annuler
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <button
                          className="bb-button-brand justify-center"
                          disabled={busyAction || plannedPriceCentsFor(selectedAppointment) <= 0}
                          onClick={() => {
                            if (plannedPriceCentsFor(selectedAppointment) <= 0) {
                              showToast("Saisissez le prix total du devis.");
                              return;
                            }
                            setPendingPriceConfirm(selectedAppointment.id);
                          }}
                          type="button"
                        >
                          Valider ce tarif
                        </button>
                        <button
                          className="bb-button-ghost justify-center"
                          disabled={busyAction}
                          onClick={() => {
                            void requestClientPhotos(selectedAppointment.id);
                          }}
                          type="button"
                        >
                          Demander des photos
                        </button>
                      </div>
                    )}
                  </div>
                  )}

                  {/* Infos utiles */}
                  <div className="mt-4 rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                    <p className="bb-eyebrow mb-4">Infos utiles</p>
                    <div className="grid gap-3">
                      <div className="flex items-center gap-3 rounded-[22px] border border-white/10 bg-black/20 p-4">
                        <span className="inline-grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-sky-300/25 bg-sky-300/10 text-sky-200">
                          <CarFront className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-xs uppercase tracking-[0.16em] text-white/35">Véhicule</p>
                          <p className="mt-1 text-sm font-semibold text-white">
                            {selectedAppointment.vehicleModel || "Véhicule non renseigné"}
                          </p>
                        </div>
                      </div>
                      <div className="rounded-[22px] border border-white/10 bg-black/20 p-4">
                        <p className="text-xs uppercase tracking-[0.16em] text-white/35">
                          Avis client
                        </p>
                        <p className="mt-2 text-sm leading-6 text-white/50">
                          La note étoilée et le commentaire client sont visibles par tous.
                        </p>
                        {selectedAppointment.userRating ? (
                          <div className="mt-2 space-y-2">
                            <div className="flex items-center gap-2">
                              <div className="bb-pill border-amber-300/25 bg-amber-300/10 text-amber-100">
                                {selectedAppointment.userRating}/5
                              </div>
                              <p className="text-sm text-white/70">Évaluation client</p>
                            </div>
                            <p className="text-sm leading-6 text-white/60">
                              {selectedAppointment.userReview || "Aucun commentaire écrit."}
                            </p>
                          </div>
                        ) : (
                          <p className="mt-2 text-sm leading-6 text-white/60">
                            Aucun avis client enregistré pour le moment.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {selectedAppointment.status === "confirmed" && (
                  <>
                  {/* Compte-rendu (pas de bouton: applique au passage en Effectue) */}
                  <div className="mt-4 rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                    <p className="bb-eyebrow">Compte-rendu (visible par le client)</p>
                    <p className="mt-3 text-sm leading-6 text-white/55">
                      Commentaire + photos sont enregistrés automatiquement au passage en{" "}
                      <strong className="text-white">Effectué</strong>.
                    </p>
                    <textarea
                      className="bb-textarea mt-4"
                      onChange={(event) =>
                        setNoteDrafts((current) => ({
                          ...current,
                          [selectedAppointment.id]: event.target.value,
                        }))
                      }
                      placeholder="Compte-rendu, préparation, particularités du véhicule..."
                      value={noteDrafts[selectedAppointment.id] ?? ""}
                    />
                  </div>

                  {/* Photos a ajouter (plusieurs, sans bouton d'upload) */}
                  <div className="mt-4 rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                    <div className="flex items-center gap-3">
                      <span className="inline-grid h-9 w-9 place-items-center rounded-xl border border-accent/25 bg-accent/10 text-accentSoft">
                        <Camera className="h-4 w-4" />
                      </span>
                      <div className="flex-1">
                        <p className="bb-eyebrow">Photos</p>
                        <p className="mt-0.5 text-sm text-white/55">
                          Ajoute plusieurs photos: elles partent au passage en Effectué.
                        </p>
                      </div>
                      {photosLoading && (
                        <Loader2 className="h-4 w-4 animate-spin text-accent" />
                      )}
                    </div>

                    <label className="mt-4 block rounded-[22px] border border-dashed border-white/15 bg-white/[0.03] p-4 text-sm text-white/65">
                      <div className="flex items-center gap-2">
                        <Camera className="h-4 w-4 text-accent" />
                        Ajouter des photos
                      </div>
                      <input
                        accept="image/*"
                        className="sr-only"
                        multiple
                        onChange={(event) => addStagedPhotos(event.target.files)}
                        ref={fileInputRef}
                        type="file"
                      />
                    </label>

                    {stagedPhotos.length > 0 && (
                      <>
                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                          {stagedPhotos.map((entry) => (
                            <div
                              className="relative overflow-hidden rounded-[22px] border border-accent/30 bg-black/30 group"
                              key={entry.url}
                            >
                              <img
                                alt=""
                                className="h-24 w-full object-cover cursor-pointer hover:scale-105 transition-transform"
                                onClick={() =>
                                  openLightbox(
                                    stagedPhotos.map((s, idx) => ({
                                      id: `staged-${idx}`,
                                      url: s.url,
                                      label: `Photo en attente d'envoi (${idx + 1}/${stagedPhotos.length})`,
                                    })),
                                    entry.url,
                                  )
                                }
                                src={entry.url}
                              />
                              <span className="bb-pill absolute left-2 top-2 border-accent/25 bg-accent/15 text-[10px] text-accentSoft pointer-events-none">
                                A envoyer
                              </span>
                              <button
                                className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white"
                                onClick={() => removeStagedPhoto(entry.url)}
                                type="button"
                              >
                                <XCircle className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                        <p className="mt-3 text-xs text-white/45">
                          {stagedPhotos.length} photo(s) prête(s) — envoyées au passage en Effectué.
                        </p>
                      </>
                    )}

                    {publicAppointmentPhotos.length > 0 && (
                      <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        {publicAppointmentPhotos.map((photo) => (
                          <div className="space-y-1.5" key={photo.id}>
                            <button
                              className="block w-full overflow-hidden rounded-[22px] border border-white/10 bg-black/30"
                              onClick={() =>
                                openLightbox(
                                  publicAppointmentPhotos.map((entry) => ({
                                    id: `public-${entry.id}`,
                                    url: entry.url,
                                    label: entry.caption,
                                  })),
                                  photo.url,
                                )
                              }
                              type="button"
                            >
                              <img
                                alt={photo.caption || "Photo rendez-vous"}
                                className="h-24 w-full object-cover transition duration-300 hover:scale-[1.04]"
                                src={photo.url}
                              />
                            </button>
                            <div className="flex gap-1.5">
                              {(["before", "after"] as const).map((cat) => (
                                <button
                                  className={cn(
                                    "flex-1 rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] transition",
                                    photo.category === cat
                                      ? "border-accent/45 bg-accent/15 text-accentSoft"
                                      : "border-white/10 bg-white/[0.03] text-white/55 hover:bg-white/[0.07]",
                                  )}
                                  key={cat}
                                  onClick={() => {
                                    void setPhotoCategory(photo.id, cat);
                                  }}
                                  type="button"
                                >
                                  {cat === "before" ? "Avant" : "Après"}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  </>
                  )}

                  {selectedAppointment.status === "done" && (
                  <>
                    {selectedAppointment.adminNote && (
                      <div className="mt-4 rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                        <p className="bb-eyebrow">Compte-rendu</p>
                        <p className="mt-3 text-sm leading-6 text-white/72">
                          {selectedAppointment.adminNote}
                        </p>
                      </div>
                    )}
                    {publicAppointmentPhotos.length > 0 && (
                      <div className="mt-4 rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                        <p className="bb-eyebrow">Photos</p>
                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                          {publicAppointmentPhotos.map((photo) => (
                            <button
                              className="block overflow-hidden rounded-[22px] border border-white/10 bg-black/30"
                              key={photo.id}
                              onClick={() =>
                                openLightbox(
                                  publicAppointmentPhotos.map((entry) => ({
                                    id: `public-${entry.id}`,
                                    url: entry.url,
                                    label: entry.caption,
                                  })),
                                  photo.url,
                                )
                              }
                              type="button"
                            >
                              <img
                                alt={photo.caption || "Photo rendez-vous"}
                                className="h-24 w-full object-cover transition duration-300 hover:scale-[1.04]"
                                src={photo.url}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                  )}
                </>
              )}
            </article>

            <article className="hidden">
              <div className="bb-section-head">
                <div>
                  <p className="bb-eyebrow">Client contextuel</p>
                  <h2 className="mt-2 text-2xl font-semibold text-white">
                    {activeClientContext
                      ? fullClientName(activeClientContext)
                      : "Aucun client"}
                  </h2>
                </div>
                {activeClientContext && (
                  <Link className="bb-button-ghost" to={clientAdminLink(activeClientContext)}>
                    Ouvrir la fiche
                  </Link>
                )}
              </div>

              {clientLoading || isNavigatingSelection ? (
                <div className="mt-6 bb-surface flex items-center gap-3 px-5 py-4 text-sm text-white/65">
                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                  Chargement du contexte client...
                </div>
              ) : activeClientContext ? (
                <>
                  <div className="mt-6 rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="bb-pill border-white/12 bg-white/[0.04] text-white/70">
                          {activeClientContext.cardCode || "Sans code"}
                        </div>
                        <h3 className="mt-4 text-2xl font-semibold text-white">
                          {fullClientName(activeClientContext)}
                        </h3>
                        <p className="mt-2 text-sm text-white/58">
                          {activeClientContext.vehicleModel || "Véhicule non renseigné"}
                        </p>
                      </div>
                      <div className="w-full rounded-[20px] border border-white/10 bg-black/20 px-4 py-3 sm:w-auto sm:text-right">
                        <p className="text-xs uppercase tracking-[0.16em] text-white/35">
                          BC'Coins
                        </p>
                        <p className="mt-2 text-xl font-semibold text-white">
                          {activeClientContext.bcPoints}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 space-y-3 text-sm text-white/65">
                      <p>{activeClientContext.phone || "Téléphone non renseigné"}</p>
                      <p>{activeClientContext.email || "Email non renseigné"}</p>
                    </div>
                  </div>

                  <div className="mt-4 rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                    <p className="text-xs uppercase tracking-[0.16em] text-white/40">
                      Historique rapide
                    </p>
                    <div className="mt-4 space-y-3">
                      {contextualClientAppointments.length === 0 ? (
                        <div className="rounded-[22px] border border-white/10 bg-black/20 p-4">
                          <p className="text-sm text-white/60">
                            Aucun rendez-vous encore rattaché à ce client.
                          </p>
                        </div>
                      ) : (
                        contextualClientAppointments.map((appointment) => (
                          <Link
                            className={cn(
                              "block w-full rounded-[22px] border p-4 text-left transition duration-200",
                              appointment.id === selectedAppointmentId
                                ? "border-accent/45 bg-accent/10"
                                : "border-white/10 bg-black/20 hover:bg-white/[0.05]",
                            )}
                            key={appointment.id}
                            to={appointmentAdminLink(appointment)}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-semibold text-white">
                                  {formatDateFR(appointment.date)} - {slotLabel(
                                    appointmentSlot(appointment),
                                  )} · {formatTimeHHMM(appointment.time)}
                                </p>
                                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-white/45">
                                  {appointmentPrimaryAction(appointment.status)}
                                </p>
                                {appointment.cleanlinessRating && (
                                  <div
                                    className={cn(
                                      "mt-2 inline-flex rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]",
                                      cleanlinessTone(appointment.cleanlinessRating),
                                    )}
                                  >
                                    {cleanlinessLabel(appointment.cleanlinessRating)}
                                  </div>
                                )}
                              </div>
                              <div
                                className={cn(
                                  "bb-pill",
                                  appointmentStatusClasses(appointment.status),
                                )}
                              >
                                {appointmentStatusLabel(appointment.status)}
                              </div>
                            </div>
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="mt-6 rounded-[18px] border border-white/10 bg-white/[0.03] p-6">
                  <p className="text-sm leading-6 text-white/62">
                    Aucun client contextuel disponible sur le panneau pour le moment.
                  </p>
                </div>
              )}
            </article>
          </aside>
        </section>
    );
  }

  function renderClientsPage() {
    return (
      <>
        {/* ── Metriques rapides ── */}
        <section className="hidden gap-3 md:grid md:grid-cols-3">
          <article className="bb-metric bb-rise">
            <span className="mb-4 inline-grid h-10 w-10 place-items-center rounded-xl border border-accent/25 bg-accent/10 text-accentSoft">
              <Users className="h-5 w-5" />
            </span>
            <p className="text-xs uppercase tracking-[0.16em] text-white/40">
              Fiches visibles
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-white">
              {filteredClients.length}
            </p>
            <p className="mt-2 text-sm text-white/55">Clients filtrés</p>
          </article>
          <article className="bb-metric bb-rise bb-rise-2">
            <span className="mb-4 inline-grid h-10 w-10 place-items-center rounded-xl border border-rose-300/25 bg-rose-300/10 text-rose-200">
              <Sparkles className="h-5 w-5" />
            </span>
            <p className="text-xs uppercase tracking-[0.16em] text-white/40">
              Fondateurs
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-white">
              {founderClientsCount}
            </p>
            <p className="mt-2 text-sm text-white/55">Membres actifs</p>
          </article>
          <article className="bb-metric bb-rise bb-rise-3">
            <span className="mb-4 inline-grid h-10 w-10 place-items-center rounded-xl border border-emerald-300/25 bg-emerald-300/10 text-emerald-200">
              <Coins className="h-5 w-5" />
            </span>
            <p className="text-xs uppercase tracking-[0.16em] text-white/40">
              Professionnels
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-white">
              {proClientsCount}
            </p>
            <p className="mt-2 text-sm text-white/55">Comptes Pro</p>
          </article>
        </section>

        {/* ── Filtre type de compte — toujours visible (meme fiche client ouverte
            sur mobile), pour pouvoir changer d'univers sans repasser par "Liste" ── */}
        <div className="flex flex-wrap gap-2">
          {[
            { key: "bbx" as const, label: "Particuliers" },
            { key: "founder" as const, label: "Abonnés et fondateurs" },
            { key: "pro" as const, label: "Pro" },
            { key: "all" as const, label: "Tout" },
          ].map((filter) => (
            <button
              className={cn(
                "rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] transition duration-200",
                clientTypeFilter === filter.key
                  ? "border-accent/45 bg-accent/10 text-white"
                  : "border-white/10 bg-white/[0.03] text-white/65 hover:bg-white/[0.05]",
              )}
              key={filter.key}
              onClick={() => {
                setClientTypeFilter(filter.key);
                // Revient a la liste : sur mobile, la fiche ouverte masquait
                // le panneau liste, donnant l'impression que le changement de
                // filtre ne faisait rien tant qu'on ne retournait pas a la liste.
                setSelectedClientId(null);
              }}
              type="button"
            >
              {filter.label}
            </button>
          ))}
        </div>

        <section className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
          {/* ── Liste clients — masquee sur mobile quand une fiche est ouverte ── */}
          <aside
            className={cn(
              "order-2 bb-surface p-5 xl:order-none",
              selectedClientId != null && "hidden xl:block",
            )}
          >
            <div className="bb-section-head">
              <div>
                <p className="bb-eyebrow">Clients</p>
                <h2 className="bb-display mt-2 text-2xl font-semibold text-white">
                  Bibliothèque rapide
                </h2>
              </div>
              <div className="bb-pill border-white/12 bg-white/[0.04] text-white/70">
                <Users className="h-3.5 w-3.5 text-accent" />
                {filteredClients.length}
              </div>
            </div>

            <div className="mt-5 grid gap-3">
              <button className="bb-button-brand justify-center" onClick={openCreateProfile} type="button">
                <Plus className="mr-2 h-4 w-4" />
                Nouveau client
              </button>
              <button
                className="bb-button-ghost justify-center"
                disabled={exportingData}
                onClick={() => {
                  void exportFullData();
                }}
                type="button"
              >
                <Download className="mr-2 h-4 w-4" />
                {exportingData ? "Export..." : "Exporter les infos"}
              </button>
              <p className="text-sm leading-6 text-white/50">
                Export hebdomadaire automatique le dimanche a 10h, plus export manuel ici.
              </p>
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
                <input
                  className="bb-input pl-11"
                  onChange={(event) => setFilterClientQuery(event.target.value)}
                  placeholder="Nom, slug, ville..."
                  value={filterClientQuery}
                />
              </div>
            </div>

            <div className="mt-5 space-y-3 xl:max-h-[920px] xl:overflow-y-auto xl:pr-1">
              {clientsLoading ? (
                <div className="bb-surface flex items-center gap-3 px-4 py-3 text-sm text-white/65">
                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                  Chargement des clients...
                </div>
              ) : clientsError ? (
                <div className="flex flex-col items-center gap-3 rounded-[18px] border border-rose-300/20 bg-rose-300/10 p-6 text-center">
                  <span className="inline-grid h-10 w-10 place-items-center rounded-xl border border-rose-300/25 bg-rose-300/10 text-rose-200">
                    <XCircle className="h-5 w-5" />
                  </span>
                  <p className="text-sm text-rose-100">{clientsError}</p>
                </div>
              ) : filteredClients.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-[18px] border border-white/10 bg-white/[0.03] p-6 text-center">
                  <span className="inline-grid h-10 w-10 place-items-center rounded-xl border border-white/12 bg-white/[0.04] text-white/35">
                    <Users className="h-5 w-5" />
                  </span>
                  <p className="text-sm text-white/55">Aucun client correspond a cette recherche.</p>
                </div>
              ) : (
                filteredClients.map((client) => {
                  const active = client.id === selectedClientId;
                  const initials = [client.firstName, client.lastName]
                    .filter(Boolean)
                    .map((n) => (n as string)[0])
                    .join("")
                    .toUpperCase() || "?";

                  return (
                    <button
                      className={cn(
                        "bb-hover-lift group w-full rounded-[18px] border p-4 text-left transition duration-200",
                        active
                          ? "border-accent/45 bg-accent/10 shadow-[0_18px_48px_rgb(var(--bb-accent-rgb)/0.12)]"
                          : "border-white/10 bg-white/[0.03] hover:border-white/20",
                      )}
                      key={client.id}
                      onClick={() => focusClient(client)}
                      type="button"
                    >
                      <div className="flex items-start gap-3">
                        {/* Avatar chip */}
                        <span className={cn(
                          "inline-grid h-10 w-10 shrink-0 place-items-center rounded-xl border text-[13px] font-bold",
                          active
                            ? "border-accent/35 bg-accent/15 text-accentSoft"
                            : "border-white/12 bg-white/[0.06] text-white/60",
                        )}>
                          {initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-base font-semibold text-white">
                              {fullClientName(client)}
                            </p>
                            {client.isFounder && (
                              <span className="bb-pill border-accent/35 bg-accent/10 text-accentSoft">
                                <Crown className="h-3 w-3" />
                              </span>
                            )}
                            <span className="bb-pill border-accent/25 bg-accent/10 text-accentSoft">
                              {client.bcPoints} BC
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-white/50">
                            {client.vehicleModel || "Véhicule non renseigné"}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <span className="bb-pill border-white/10 bg-white/[0.03] text-white/40">
                              {client.clientType === "data"
                                ? "Data"
                                : client.clientType === "pro"
                                  ? client.cardCode || "Pro"
                                  : client.cardCode || "BBX"}
                            </span>
                            {client.city && (
                              <span className="bb-pill border-white/10 bg-white/[0.03] text-white/40">
                                {client.city}
                              </span>
                            )}
                          </div>
                        </div>
                        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-white/25 transition group-hover:translate-x-1 group-hover:text-accent" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* ── Fiche client detaillee — plein ecran sur mobile quand ouverte ── */}
          <section
            className={cn(
              "order-1 space-y-4 xl:order-none",
              selectedClientId == null && "hidden xl:block",
            )}
          >
            <article
              className={cn(
                "bb-surface p-6",
                selectedClientId != null &&
                  "border-accent/30 shadow-[0_18px_48px_rgb(var(--bb-accent-rgb)/0.1)]",
              )}
            >
              {/* Navigation rapide : retour a la liste (mobile) + client precedent/suivant */}
              {selectedClientId != null && (
                <div className="mb-4 flex items-center justify-between gap-2">
                  <button
                    className="bb-button-ghost px-3 py-2 text-xs xl:hidden"
                    onClick={() => setSelectedClientId(null)}
                    type="button"
                  >
                    <ArrowRight className="mr-1.5 h-3.5 w-3.5 rotate-180" />
                    Liste
                  </button>
                  <div className="ml-auto flex items-center gap-1.5">
                    {(() => {
                      const idx = filteredClients.findIndex(
                        (client) => client.id === selectedClientId,
                      );
                      return (
                        <>
                          <button
                            aria-label="Client précédent"
                            className="bb-icon-btn h-9 w-9"
                            disabled={idx <= 0}
                            onClick={() => {
                              const previous = filteredClients[idx - 1];
                              if (previous) focusClient(previous);
                            }}
                            type="button"
                          >
                            <ArrowRight className="h-4 w-4 rotate-180" />
                          </button>
                          <span className="text-xs font-semibold tabular-nums text-white/45">
                            {idx + 1}/{filteredClients.length}
                          </span>
                          <button
                            aria-label="Client suivant"
                            className="bb-icon-btn h-9 w-9"
                            disabled={idx < 0 || idx >= filteredClients.length - 1}
                            onClick={() => {
                              const next = filteredClients[idx + 1];
                              if (next) focusClient(next);
                            }}
                            type="button"
                          >
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}
              <div className="bb-section-head">
                <div>
                  <p className="bb-eyebrow">Client actif</p>
                  <h2 className="bb-display mt-2 text-2xl font-semibold text-white">
                    {managedClient ? fullClientName(managedClient) : "Aucun client"}
                  </h2>
                </div>
              </div>

              {clientLoading || isNavigatingSelection ? (
                <div className="mt-6 bb-surface flex items-center gap-3 px-5 py-4 text-sm text-white/65">
                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                  Chargement de la fiche client...
                </div>
              ) : managedClient ? (
                <>
                  {/* Identité — signature carte membre */}
                  <div className="bb-gold-frame mt-6 rounded-[18px] border border-white/10 bg-[var(--bb-glass-solid)] p-5">
                    <div className="flex items-start gap-4">
                      {/* Avatar large */}
                      <div className={cn(
                        "inline-grid h-14 w-14 shrink-0 place-items-center rounded-2xl border text-lg font-bold",
                        managedClient.isFounder
                          ? "border-accent/35 bg-accent/[0.12] text-accentSoft"
                          : "border-white/12 bg-white/[0.06] text-white/60",
                      )}>
                        {([managedClient.firstName, managedClient.lastName]
                          .filter(Boolean)
                          .map((n) => (n as string)[0])
                          .join("")
                          .toUpperCase()) || "?"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap gap-2">
                          <div className="bb-pill border-white/12 bg-white/[0.04] text-white/70">
                            {managedClient.clientType === "data"
                              ? "Data"
                              : managedClient.clientType === "pro"
                                ? "Pro"
                                : managedClient.cardCode || "Sans code"}
                          </div>
                          {managedClient.isFounder && (
                            <div className="bb-pill border-accent/35 bg-accent/10 text-accentSoft">
                              <Crown className="h-3.5 w-3.5" />
                              Fondateur
                            </div>
                          )}
                        </div>
                        <h3 className="bb-display mt-3 text-2xl font-semibold text-white">
                          {fullClientName(managedClient)}
                        </h3>
                        <p className="mt-1 text-sm text-white/55">
                          {managedClient.vehicleModel || "Véhicule non renseigné"}
                        </p>
                      </div>
                      <div className="rounded-[20px] border border-white/10 bg-black/20 px-4 py-3 text-right">
                        <p className="text-xs uppercase tracking-[0.16em] text-white/35">
                          BC&apos;Coins
                        </p>
                        <p className="mt-2 text-xl font-semibold tabular-nums text-white">
                          {managedClient.bcPoints}
                        </p>
                        <p className="mt-2 text-sm text-white/55">Solde fidélité</p>
                      </div>
                    </div>

                    {/* Coordonnees */}
                    <div className="mt-5 grid gap-2 rounded-[22px] border border-white/10 bg-black/15 p-4">
                      {managedClient.phone && (
                        <div className="flex items-center gap-3">
                          <Phone className="h-4 w-4 shrink-0 text-white/30" />
                          <p className="text-sm text-white/65">{managedClient.phone}</p>
                        </div>
                      )}
                      {!managedClient.phone && (
                        <p className="text-sm text-white/35">Téléphone non renseigné</p>
                      )}
                      {managedClient.email && (
                        <div className="flex items-center gap-3">
                          <Mail className="h-4 w-4 shrink-0 text-white/30" />
                          <p className="text-sm text-white/65">{managedClient.email}</p>
                        </div>
                      )}
                      {!managedClient.email && (
                        <p className="text-sm text-white/35">Email non renseigné</p>
                      )}
                      <p className="text-sm text-white/45">
                        {[
                          managedClient.addressLine1,
                          managedClient.addressLine2,
                          managedClient.postalCode,
                          managedClient.city,
                        ]
                          .filter(Boolean)
                          .join(", ") || "Adresse non renseignée"}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-3">
                      <button className="bb-button-ghost" onClick={openEditProfile} type="button">
                        <PencilLine className="mr-2 h-4 w-4" />
                        Modifier le profil
                      </button>
                      {managedClient.clientType === "bbx" || managedClient.clientType === "pro" ? (
                        <>
                          <Link className="bb-button-ghost" to={`/card/${managedClient.slug}`}>
                            <ExternalLink className="mr-2 h-4 w-4" />
                            Voir carte client
                          </Link>
                          <button
                            aria-label="Copier le lien de la carte client"
                            className="bb-button-ghost px-4"
                            onClick={() => {
                              void copyClientCardLink(managedClient);
                            }}
                            title="Copier le lien de la carte client"
                            type="button"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        </>
                      ) : (
                        <div className="bb-pill border-white/12 bg-white/[0.04] text-white/65">
                          Client Data sans carte
                        </div>
                      )}
                      {managedClient.phone && (
                        <a
                          className="bb-button-ghost"
                          href={`tel:${normalizePhoneForTel(managedClient.phone)}`}
                        >
                          <Phone className="mr-2 h-4 w-4" />
                          Appeler
                        </a>
                      )}
                      {managedClient.email && (
                        <a
                          className="bb-button-ghost"
                          href={`mailto:${managedClient.email}`}
                        >
                          <Mail className="mr-2 h-4 w-4" />
                          Email
                        </a>
                      )}
                      <button
                        className="bb-button-danger"
                        onClick={() => {
                          void removeClientAccount(managedClient);
                        }}
                        type="button"
                      >
                        <XCircle className="mr-2 h-4 w-4" />
                        Supprimer le compte
                      </button>
                    </div>
                  </div>

                  {/* Garage du client : consultation et remplacement de la photo. */}
                  <div className="mt-4 rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="bb-eyebrow">Garage</p>
                        <h3 className="bb-display mt-2 text-xl font-semibold text-white">
                          Véhicules du client
                        </h3>
                      </div>
                      <span className="bb-pill border-white/12 bg-white/[0.04] text-white/60">
                        {managedVehicles.length} véhicule{managedVehicles.length > 1 ? "s" : ""}
                      </span>
                    </div>

                    {managedVehicles.length === 0 ? (
                      <div className="mt-4 rounded-[22px] border border-dashed border-white/12 bg-black/15 p-5 text-center">
                        <CarFront className="mx-auto h-7 w-7 text-white/25" />
                        <p className="mt-2 text-sm text-white/45">Aucun véhicule enregistré.</p>
                      </div>
                    ) : (
                      <div className="mt-4 grid gap-3 md:grid-cols-2">
                        {managedVehicles.map((vehicle) => (
                          <article className="overflow-hidden rounded-[22px] border border-white/10 bg-black/20" key={vehicle.id}>
                            <div className="relative h-36 bg-white/[0.03]">
                              {vehicle.imageUrl ? (
                                <img
                                  alt={vehicle.model || vehicle.label || "Véhicule"}
                                  className="h-full w-full object-cover"
                                  src={vehicle.imageUrl}
                                />
                              ) : (
                                <div className="grid h-full place-items-center text-white/20">
                                  <CarFront className="h-12 w-12" />
                                </div>
                              )}
                              {vehicle.isPrimary && (
                                <span className="bb-pill absolute left-3 top-3 border-accent/35 bg-black/70 text-accentSoft">
                                  Principal
                                </span>
                              )}
                            </div>
                            <div className="p-4">
                              <p className="font-semibold text-white">
                                {vehicle.model || vehicle.label || "Véhicule"}
                              </p>
                              <p className="mt-1 text-sm uppercase tracking-[0.12em] text-white/45">
                                {vehicle.plate || "Plaque non renseignée"}
                              </p>
                              <label className="bb-button-ghost mt-4 w-full cursor-pointer justify-center">
                                {vehiclePhotoBusyId === vehicle.id ? (
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                  <Camera className="mr-2 h-4 w-4" />
                                )}
                                {vehicle.imageUrl ? "Remplacer la photo" : "Ajouter une photo"}
                                <input
                                  accept="image/*"
                                  className="hidden"
                                  disabled={vehiclePhotoBusyId != null}
                                  onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    if (file) void uploadAdminVehiclePhoto(vehicle.id, file);
                                    event.currentTarget.value = "";
                                  }}
                                  type="file"
                                />
                              </label>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>

                  {(selectedClient?.subscriptions ?? []).filter(isLive).map((subscription) => (
                    <Link
                      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-accent/30 bg-accent/[0.07] p-5"
                      key={subscription.id}
                      to="/admin/abonnements"
                    >
                      <span>
                        <span className="block text-lg font-semibold text-white">{subscription.planName}, {formatMoneyCents(subscription.priceCents)}</span>
                        <span className="mt-1 block text-sm text-white/60">{subscription.vehicleLabel}, engagement jusqu&apos;au {longDate(subscription.commitmentEnd)}</span>
                      </span>
                      <span className="text-sm text-accentSoft">
                        {subscription.status === "past_due" ? "Paiement refusé" : subscription.nextCharge ? `Prochain débit le ${longDate(subscription.nextCharge.on)}` : "Arrêt programmé"}
                      </span>
                    </Link>
                  ))}

                  {/* Fidélité + conditions */}
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div className="rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="bb-eyebrow">Fidélité</p>
                          <p className="mt-2 text-3xl font-semibold tabular-nums text-white">
                            {managedClient.bcPoints} <span className="text-base text-accentSoft">BC'Coins</span>
                          </p>
                        </div>
                        <Coins className="h-7 w-7 text-accent" />
                      </div>

                      <p className="mt-3 text-sm leading-6 text-white/55">
                        Solde de fidélité attribué après les prestations payées.
                      </p>
                      {managedClient.reviewBoxRewardLabel && (
                        <p className="mt-3 rounded-[16px] border border-accent/25 bg-accent/[0.06] px-3 py-2 text-sm text-white/75">
                          <span className="font-semibold text-accentSoft">Box avis gagnée :</span>{" "}
                          {managedClient.reviewBoxRewardLabel} — à remettre au prochain passage.
                        </p>
                      )}
                    </div>

                    <div className="rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="bb-eyebrow">Conditions</p>
                          <p className="mt-2 text-lg font-semibold text-white">
                            {managedClientTermsAccepted
                              ? "Conditions acceptées"
                              : "Conditions non acceptées"}
                          </p>
                        </div>
                        <div
                          className={cn(
                            "bb-pill",
                            managedClientTermsAccepted
                              ? "border-emerald-400/35 bg-emerald-300/10 text-emerald-100"
                              : "border-amber-400/35 bg-amber-300/10 text-amber-100",
                          )}
                        >
                          {managedClientTermsAccepted ? "Conforme" : "A valider"}
                        </div>
                      </div>

                      <div className="mt-4 space-y-3 text-sm text-white/55">
                        <p>
                          Conditions acceptées le: {formatUnixDateTimeFR(managedClient.termsAcceptedAt)}
                        </p>
                        <p>
                          {managedClient.email
                            ? "L'adresse e-mail est renseignée pour les notifications et factures."
                            : "Ajoutez une adresse e-mail pour les notifications et factures."}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Qualite vehicule + BC'Coins */}
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div className="rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                      <p className="bb-eyebrow mb-3">Qualité véhicule moyenne</p>
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            "bb-pill",
                            cleanlinessTone(
                              cleanlinessAverageRating(selectedClient?.cleanliness.averageScore),
                            ),
                          )}
                        >
                          {selectedClient?.cleanliness.averageScore == null
                            ? "Aucune note"
                            : cleanlinessLabel(
                                cleanlinessAverageRating(selectedClient.cleanliness.averageScore),
                              )}
                        </div>
                        <p className="text-sm text-white/55">
                          {selectedClient?.cleanliness.averageScore == null
                            ? `${selectedClient?.cleanliness.total || 0} rendez-vous notés`
                            : `Moyenne ${selectedClient.cleanliness.averageScore}/3 sur ${selectedClient.cleanliness.total} rendez-vous`}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="bb-eyebrow">BC&apos;Coins</p>
                          <p className="mt-2 text-base font-semibold text-white">
                            Ajuster le solde ou suivre les demandes
                          </p>
                        </div>
                        <div className="bb-pill border-accent/25 bg-accent/10 text-accentSoft">
                          {managedClient.bcPoints} points
                        </div>
                      </div>

                      <div className="mt-4 space-y-3">
                        <label className="space-y-2">
                          <span className="text-xs uppercase tracking-[0.16em] text-white/35">
                            Ajustement manuel
                          </span>
                          <input
                            className="bb-input"
                            inputMode="numeric"
                            onChange={(event) => setPointsDeltaDraft(event.target.value)}
                            placeholder="Ex: 100 ou -100"
                            value={pointsDeltaDraft}
                          />
                        </label>

                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { label: "+100", value: 100 },
                            { label: "+300", value: 300 },
                            { label: "-100", value: -100 },
                            { label: "-300", value: -300 },
                          ].map((preset) => (
                            <button
                              className="bb-button-ghost px-4 py-2"
                              disabled={busyPoints}
                              key={preset.label}
                              onClick={() => {
                                void updateClientPoints(preset.value);
                              }}
                              type="button"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>

                        <button
                          className="bb-button-brand w-full"
                          disabled={busyPoints}
                          onClick={() => {
                            void updateClientPoints();
                          }}
                          type="button"
                        >
                          {busyPoints ? "Mise à jour..." : "Appliquer l'ajustement"}
                        </button>
                      </div>

                      <div className="mt-5 border-t border-white/10 pt-4">
                        <p className="bb-eyebrow mb-3">Dernières demandes BC&apos;Coins</p>
                        <div className="space-y-2">
                          {selectedClient?.rewardRedemptions.length ? (
                            selectedClient.rewardRedemptions.slice(0, 3).map((redemption) => (
                              <div className="flex items-center justify-between gap-3 rounded-[18px] border border-white/10 bg-black/20 px-3 py-2.5" key={redemption.id}>
                                <div>
                                  <p className="text-sm font-semibold text-white">
                                    {redemption.rewardLabel}
                                  </p>
                                  <p className="text-xs text-white/40">
                                    {formatUnixDateTimeFR(redemption.createdAt)}
                                  </p>
                                </div>
                                <div className="bb-pill border-white/12 bg-white/[0.04] text-white/70">
                                  {redemption.status}
                                </div>
                              </div>
                            ))
                          ) : (
                            <p className="text-sm text-white/50">Aucune demande enregistrée.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Historique rendez-vous — replie par defaut (divulgation progressive) */}
                  <details className="group/hist mt-4 rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                      <p className="bb-eyebrow">Historique rapide du client</p>
                      <span className="flex items-center gap-2">
                        <span className="bb-pill border-white/12 bg-white/[0.04] text-white/60">
                          {selectedClientAppointments.length}
                        </span>
                        <ArrowRight className="h-4 w-4 rotate-90 text-white/40 transition-transform duration-200 group-open/hist:-rotate-90" />
                      </span>
                    </summary>
                    <div className="mt-4 space-y-3">
                      {selectedClientAppointments.length === 0 ? (
                        <div className="flex flex-col items-center gap-3 rounded-[22px] border border-white/10 bg-black/20 p-6 text-center">
                          <span className="inline-grid h-10 w-10 place-items-center rounded-xl border border-white/12 bg-white/[0.04] text-white/30">
                            <CalendarClock className="h-5 w-5" />
                          </span>
                          <p className="text-sm text-white/50">
                            Aucun rendez-vous encore rattaché à ce client.
                          </p>
                        </div>
                      ) : (
                        selectedClientAppointments.map((appointment) => {
                          const statusTints: Record<string, string> = {
                            requested: "border-amber-300/25 bg-amber-300/10 text-amber-200",
                            confirmed: "border-sky-300/25 bg-sky-300/10 text-sky-200",
                            done: "border-emerald-300/25 bg-emerald-300/10 text-emerald-200",
                            cancelled: "border-rose-300/25 bg-rose-300/10 text-rose-200",
                          };
                          const iconTint = statusTints[appointment.status] ?? "border-white/12 bg-white/[0.04] text-white/40";
                          return (
                            <Link
                              className="bb-hover-lift group block w-full rounded-[22px] border border-white/10 bg-black/20 p-4 text-left transition duration-200 hover:border-white/20"
                              key={appointment.id}
                              to={appointmentAdminLink(appointment)}
                            >
                              <div className="flex items-center gap-3">
                                <span className={cn("inline-grid h-8 w-8 shrink-0 place-items-center rounded-xl border", iconTint)}>
                                  <CalendarClock className="h-4 w-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-semibold text-white">
                                    {formatDateFR(appointment.date)} &middot; {slotLabel(
                                      appointmentSlot(appointment),
                                    )} &middot; {formatTimeHHMM(appointment.time)}
                                  </p>
                                  <p className="mt-0.5 text-xs uppercase tracking-[0.14em] text-white/40">
                                    {appointmentPrimaryAction(appointment.status)}
                                  </p>
                                </div>
                                <div
                                  className={cn(
                                    "bb-pill shrink-0",
                                    appointmentStatusClasses(appointment.status),
                                  )}
                                >
                                  {appointmentStatusLabel(appointment.status)}
                                </div>
                                <ArrowRight className="h-4 w-4 shrink-0 text-white/25 transition group-hover:translate-x-1 group-hover:text-accent" />
                              </div>
                            </Link>
                          );
                        })
                      )}
                    </div>
                  </details>

                  {/* Notes internes */}
                  <div className="mt-4 rounded-[18px] border border-white/10 bg-white/[0.03] p-5">
                    <div className="flex items-start gap-3">
                      <span className="inline-grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-accent/25 bg-accent/10 text-accentSoft">
                        <PencilLine className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="bb-eyebrow">Notes internes</p>
                        <p className="mt-2 text-sm leading-6 text-white/55">
                          {managedClient.notes || "Aucune note interne pour ce client."}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center gap-3 rounded-[22px] border border-white/10 bg-black/20 p-3">
                      <div className="rounded-xl border border-sky-300/25 bg-sky-300/10 p-2 text-sky-200">
                        <CarFront className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {managedClient.isFounder
                            ? "Membre Fondateur"
                            : managedClient.clientType === "pro"
                              ? "Compte professionnel"
                              : "Particulier"}
                        </p>
                        <p className="mt-0.5 text-sm text-white/45">
                          {managedClient.city || "Ville non renseignée"}
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="mt-6 flex flex-col items-center gap-3 rounded-[18px] border border-white/10 bg-white/[0.03] p-8 text-center">
                  <span className="inline-grid h-12 w-12 place-items-center rounded-2xl border border-white/12 bg-white/[0.04] text-white/30">
                    <Users className="h-6 w-6" />
                  </span>
                  <div>
                    <p className="text-base font-semibold text-white">Aucun client sélectionné</p>
                    <p className="mt-1 text-sm leading-6 text-white/50">
                      Choisissez un client dans la liste pour ouvrir sa fiche détaillée.
                    </p>
                  </div>
                </div>
              )}
            </article>
          </section>
        </section>
      </>
    );
  }

  return (
    <div className="bb-shell admin-shell pb-16">
      <InterfaceMotion scope=".admin-shell" identity={adminSection} />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-[-6rem] top-24 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
        <div className="absolute right-[-7rem] top-12 h-80 w-80 rounded-full bg-sky-400/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-accent/10 blur-3xl" />
      </div>

      <main className="bb-content">
        {/* Barre du haut mobile : hamburger qui ouvre le menu complet */}
        <div className="admin-mobile-header mb-4 flex items-center gap-3 md:hidden">
          <button
            aria-label="Ouvrir le menu"
            aria-expanded={adminMenuOpen}
            className="bb-icon-btn"
            onClick={() => setAdminMenuOpen(true)}
            type="button"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <img
              alt=""
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-white/10"
              src="/app-icon-192.png"
            />
            <p className="bb-display text-sm font-bold text-white">Bryan Cars · Admin</p>
          </div>
        </div>

        {/* Tiroir lateral (mobile) : tout au meme endroit */}
        {adminMenuOpen && (
          <MediaDialog className="admin-drawer" label="Navigation administration" onClose={() => setAdminMenuOpen(false)}>

            <div className="bb-drawer-in absolute inset-y-0 left-0 flex w-[84%] max-w-xs flex-col gap-3 overflow-y-auto bg-[var(--bb-glass-solid-2)] p-3 shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
              <div className="flex justify-end">
                <button
                  aria-label="Fermer le menu"
                  className="bb-icon-btn"
                  onClick={() => setAdminMenuOpen(false)}
                  type="button"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderAdminMenu(() => setAdminMenuOpen(false))}
            </div>
          </MediaDialog>
        )}

        <div className="admin-layout md:flex md:items-start md:gap-6">
          {/* Menu lateral — desktop */}
          <aside className="admin-rail hidden md:block md:w-60 md:shrink-0">
            {renderAdminMenu()}
          </aside>

          {/* Colonne contenu */}
          <div className="min-w-0 flex-1 space-y-6 md:space-y-8">
            {/* Bandeau de section — meme signature que la carte membre client. */}
            <section className="admin-section-heading">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-4xl">
                    <p className="bb-eyebrow">Opérations Bryan Cars</p>
                    <h1 className="bb-title mt-3">{sectionTitle}</h1>
                    <p className="bb-subtitle mt-3 max-w-3xl">{sectionSubtitle}</p>
                  </div>
                  <span className="bb-member-tier">Admin</span>
                </div>
              </div>
            </section>

            {adminSection === "appointments" || adminSection === "delivery"
              ? renderAppointmentsPage()
              : adminSection === "devis"
                ? renderQuotesPage()
                : adminSection === "subscriptions"
                  ? <AdminSubscriptions onOverview={setSubscriptionOverview} />
                : adminSection === "sales"
                  ? renderPartnerSalesPage()
                : adminSection === "archives"
                  ? renderArchivesPage()
                  : adminSection === "clients"
                    ? renderClientsPage()
                    : adminSection === "stats"
                      ? renderStatsPage()
                      : adminSection === "events"
                        ? renderEventsPage()
                        : adminSection === "comms"
                          ? renderCommsPage()
                          : adminSection === "settings"
                            ? renderSettingsPage()
                            : renderHomePage()}
          </div>
        </div>
      </main>

      {drawEvent && (
        <DrawModal
          eventId={drawEvent.id}
          eventTitle={drawEvent.title}
          onClose={() => setDrawEvent(null)}
          onFinished={() => {
            void loadEvents();
          }}
        />
      )}

      {profileModalOpen && profileDraft && (
        <div className="bb-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-black/80 px-3 pb-3 pt-8 backdrop-blur-md md:items-center">
          <div className="bb-modal-panel bb-surface-strong w-full max-w-3xl p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="bb-eyebrow">
                  {profileMode === "new" ? "Création client" : "Edition client"}
                </p>
                <h3 className="bb-display mt-3 text-2xl font-semibold text-white">
                  {profileMode === "new"
                    ? "Nouveau client Bryan Cars"
                    : "Mettre à jour la fiche"}
                </h3>
              </div>
              <button
                className="bb-button-ghost"
                disabled={profileSubmitting}
                onClick={() => {
                  setProfileModalOpen(false);
                  setProfileDraft(null);
                  setFounderMediaFile(null);
                }}
                type="button"
              >
                Fermer
              </button>
            </div>

            <div className="mt-6 grid max-h-[70vh] gap-4 overflow-y-auto pr-1 md:grid-cols-2">
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Prénom
                </span>
                <input
                  className="bb-input"
                  onChange={(event) => updateProfileDraft("firstName", event.target.value)}
                  value={profileDraft.firstName}
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Nom
                </span>
                <input
                  className="bb-input"
                  onChange={(event) => updateProfileDraft("lastName", event.target.value)}
                  value={profileDraft.lastName}
                />
              </label>
              <label className="space-y-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Société
                </span>
                <input
                  className="bb-input"
                  onChange={(event) => updateProfileDraft("company", event.target.value)}
                  value={profileDraft.company}
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Téléphone
                </span>
                <input
                  className="bb-input"
                  onChange={(event) => updateProfileDraft("phone", event.target.value)}
                  value={profileDraft.phone}
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Email
                </span>
                <input
                  className="bb-input"
                  onChange={(event) => updateProfileDraft("email", event.target.value)}
                  value={profileDraft.email}
                />
              </label>
              <div className="rounded-[18px] border border-white/10 bg-white/[0.03] p-4 md:col-span-2">
                <p className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Type de compte
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    { value: "bbx" as const, label: "Particulier", clientType: "bbx" as const, isFounder: false },
                    { value: "founder" as const, label: "Fondateur à vie", clientType: "bbx" as const, isFounder: true },
                    { value: "pro" as const, label: "Pro", clientType: "pro" as const, isFounder: false },
                  ].map((option) => {
                    const selected =
                      option.value === "founder"
                        ? profileDraft.clientType === "bbx" && profileDraft.isFounder
                        : option.value === "pro"
                          ? profileDraft.clientType === "pro"
                          : profileDraft.clientType === "bbx" && !profileDraft.isFounder;
                    return (
                      <button
                        className={cn(
                          "rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] transition duration-200",
                          selected
                            ? "border-accent/45 bg-accent/10 text-white"
                            : "border-white/10 bg-black/20 text-white/60 hover:bg-white/[0.04]",
                        )}
                        key={option.value}
                        onClick={() =>
                          setProfileDraft((current) =>
                            current
                              ? {
                                  ...current,
                                  clientType: option.clientType,
                                  isFounder: option.isFounder,
                                }
                              : current,
                          )
                        }
                        type="button"
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                {((profileDraft.clientType === "bbx" && profileDraft.isFounder) || profileDraft.clientType === "pro") && (
                  <label className="mt-4 block space-y-2">
                    <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                      Image personnalisée
                    </span>
                    <input
                      className="bb-input"
                      onChange={(event) => setFounderMediaFile(event.target.files?.[0] ?? null)}
                      type="file"
                    />
                    <p className="text-sm text-white/50">
                      {founderMediaFile
                        ? founderMediaFile.name
                        : "Ajoutez un visuel premium affiché sur la carte du client."}
                    </p>
                  </label>
                )}
              </div>
              <label className="space-y-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Adresse
                </span>
                <input
                  className="bb-input"
                  onChange={(event) =>
                    updateProfileDraft("addressLine1", event.target.value)
                  }
                  value={profileDraft.addressLine1}
                />
              </label>
              <label className="space-y-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Complément
                </span>
                <input
                  className="bb-input"
                  onChange={(event) =>
                    updateProfileDraft("addressLine2", event.target.value)
                  }
                  value={profileDraft.addressLine2}
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Code postal
                </span>
                <input
                  className="bb-input"
                  onChange={(event) =>
                    updateProfileDraft("postalCode", event.target.value)
                  }
                  value={profileDraft.postalCode}
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Ville
                </span>
                <input
                  className="bb-input"
                  onChange={(event) => updateProfileDraft("city", event.target.value)}
                  value={profileDraft.city}
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Véhicule
                </span>
                <input
                  className="bb-input"
                  onChange={(event) =>
                    updateProfileDraft("vehicleModel", event.target.value)
                  }
                  value={profileDraft.vehicleModel}
                />
              </label>
              {profileMode === "edit" && selectedClientData && (
                <div className="rounded-[18px] border border-white/10 bg-white/[0.03] p-4 md:col-span-2">
                  <p className="text-xs uppercase tracking-[0.16em] text-white/40">
                    Conditions
                  </p>
                  <div className="mt-3 grid gap-3 text-sm text-white/65 md:grid-cols-2">
                    <p>
                      Conditions acceptées le:{" "}
                      {formatUnixDateTimeFR(selectedClientData.termsAcceptedAt)}
                    </p>
                  </div>
                </div>
              )}
              <label className="space-y-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.16em] text-white/40">
                  Notes internes
                </span>
                <textarea
                  className="bb-textarea"
                  onChange={(event) => updateProfileDraft("notes", event.target.value)}
                  value={profileDraft.notes}
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                className="bb-button-ghost"
                disabled={profileSubmitting}
                onClick={() => {
                  setProfileModalOpen(false);
                  setProfileDraft(null);
                }}
                type="button"
              >
                Annuler
              </button>
              <button
                className="bb-button-brand"
                disabled={profileSubmitting}
                onClick={() => {
                  void submitProfile();
                }}
                type="button"
              >
                {profileSubmitting ? "Enregistrement..." : "Enregistrer la fiche"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── LOT "Confort mobile" : bouton d'acces rapide flottant (mobile) ──────
          Retirable d'un coup : supprimer ce bloc + l'etat fabOpen. Raccourcis 1
          tap vers Demandes / Livraisons / Clients, avec compteurs. */}
      <div className="fixed bottom-5 right-4 z-[35] flex flex-col items-end gap-3 md:hidden">
        {fabOpen && (
          <div className="bb-rise flex flex-col items-end gap-2">
            {[
              {
                to: "/admin/appointments",
                icon: CalendarClock,
                label: "Demandes",
                badge: pendingRequests.length,
              },
              {
                to: "/admin/delivery",
                icon: Truck,
                label: "Livraisons",
                badge: deliveryPendingCount,
              },
              { to: "/admin/clients", icon: Users, label: "Clients", badge: 0 },
            ].map((item) => {
              const ItemIcon = item.icon;
              return (
                <Link
                  className="flex items-center gap-2 rounded-full border border-white/12 bg-[var(--bb-glass-solid-2)] py-2 pl-3 pr-4 shadow-[0_12px_40px_rgba(0,0,0,0.5)] transition active:scale-95"
                  key={item.to}
                  onClick={() => setFabOpen(false)}
                  to={item.to}
                >
                  <span className="relative inline-grid h-8 w-8 place-items-center rounded-full border border-accent/25 bg-accent/[0.1] text-accent">
                    <ItemIcon className="h-4 w-4" />
                    {item.badge > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 inline-grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-[var(--bb-button-ink)]">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className="text-sm font-semibold text-white">{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
        <button
          aria-label="Accès rapide"
          className="inline-grid h-14 w-14 place-items-center rounded-full bg-accent text-[var(--bb-button-ink)] shadow-[0_16px_44px_rgb(var(--bb-accent-rgb)/0.5)] transition active:scale-95"
          onClick={() => setFabOpen((open) => !open)}
          type="button"
        >
          {fabOpen ? <X className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
        </button>
      </div>

      {toast && (
        <div className="fixed inset-x-0 bottom-5 z-[70] flex justify-center px-4">
          <div className="rounded-full border border-white/10 bg-black/80 px-4 py-3 text-sm text-white shadow-2xl backdrop-blur-md">
            {toast}
          </div>
        </div>
      )}

      <ImageLightbox
        currentUrl={lightboxUrl}
        images={lightboxImages}
        onChange={setLightboxUrl}
        onClose={() => setLightboxUrl(null)}
      />
    </div>
  );
}
