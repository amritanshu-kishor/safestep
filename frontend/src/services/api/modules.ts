import { apiRequest, ApiError } from "./client";
import { listIncidents } from "./incidents";
import type {
  ActivityEvent,
  GuardianAlertRecord,
  GuardianContact,
  ThreatIntelligenceEntry,
  UserSettings,
} from "./types";
import {
  getDevPreviewActivity,
  getDevPreviewContacts,
  getDevPreviewGuardianAlerts,
  getDevPreviewIntelligence,
  isDevPreviewEnabled,
} from "@/services/devMocks/previewData";

export interface EndpointLoadResult<T> {
  data: T;
  endpointAvailable: boolean;
  usingDevPreview: boolean;
  notice?: string;
}

export async function fetchThreatIntelligence(
  query?: string,
  signal?: AbortSignal
): Promise<EndpointLoadResult<ThreatIntelligenceEntry[]>> {
  const suffix = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
  try {
    const data = await apiRequest<ThreatIntelligenceEntry[]>(`/api/v1/threat-intelligence${suffix}`, {
      signal,
    });
    return { data, endpointAvailable: true, usingDevPreview: false };
  } catch (error) {
    if (error instanceof ApiError && error.isUnavailableEndpoint) {
      if (isDevPreviewEnabled()) {
        return {
          data: getDevPreviewIntelligence(),
          endpointAvailable: false,
          usingDevPreview: true,
          notice: "Threat intelligence endpoint (/api/v1/threat-intelligence) is not yet available on the backend. Showing dev preview fixture.",
        };
      }
      return {
        data: [],
        endpointAvailable: false,
        usingDevPreview: false,
        notice:
          "Live threat intelligence feeds (/api/v1/threat-intelligence) are not yet exposed by the backend service. Intelligence cannot be verified until connected.",
      };
    }
    throw error;
  }
}

export async function fetchGuardianContacts(
  signal?: AbortSignal
): Promise<EndpointLoadResult<GuardianContact[]>> {
  try {
    const data = await apiRequest<GuardianContact[]>("/api/v1/guardian/contacts", { signal });
    return { data, endpointAvailable: true, usingDevPreview: false };
  } catch (error) {
    if (error instanceof ApiError && error.isUnavailableEndpoint) {
      if (isDevPreviewEnabled()) {
        return {
          data: getDevPreviewContacts(),
          endpointAvailable: false,
          usingDevPreview: true,
          notice: "Family Guardian contacts endpoint (/api/v1/guardian/contacts) is not yet mounted on the backend. Showing dev preview contact.",
        };
      }
      return {
        data: [],
        endpointAvailable: false,
        usingDevPreview: false,
        notice:
          "Family Guardian contacts service (/api/v1/guardian/contacts) is awaiting backend deployment.",
      };
    }
    throw error;
  }
}

export async function createGuardianContact(
  payload: {
    name: string;
    relationship: string;
    channel: string;
    alertPreference: GuardianContact["alertPreference"];
    consentConfirmed: boolean;
  },
  signal?: AbortSignal
): Promise<GuardianContact> {
  return apiRequest<GuardianContact>("/api/v1/guardian/contacts", {
    method: "POST",
    body: payload,
    signal,
  });
}

export async function fetchGuardianAlerts(
  signal?: AbortSignal
): Promise<EndpointLoadResult<GuardianAlertRecord[]>> {
  try {
    const data = await apiRequest<GuardianAlertRecord[]>("/api/v1/guardian/alerts", { signal });
    return { data, endpointAvailable: true, usingDevPreview: false };
  } catch (error) {
    if (error instanceof ApiError && error.isUnavailableEndpoint) {
      return {
        data: isDevPreviewEnabled() ? getDevPreviewGuardianAlerts() : [],
        endpointAvailable: false,
        usingDevPreview: isDevPreviewEnabled(),
        notice: "Family Guardian alert history (/api/v1/guardian/alerts) is awaiting backend deployment.",
      };
    }
    throw error;
  }
}

export async function sendGuardianAlert(
  payload: { contactId: string; incidentId?: string; message: string },
  signal?: AbortSignal
): Promise<GuardianAlertRecord> {
  return apiRequest<GuardianAlertRecord>("/api/v1/guardian/alerts", {
    method: "POST",
    body: payload,
    signal,
  });
}

export async function fetchActivityHistory(
  signal?: AbortSignal
): Promise<EndpointLoadResult<ActivityEvent[]>> {
  try {
    const data = await apiRequest<ActivityEvent[]>("/api/v1/activity", { signal });
    return { data, endpointAvailable: true, usingDevPreview: false };
  } catch (error) {
    if (error instanceof ApiError && error.isUnavailableEndpoint) {
      // Derive honest activity records from live /api/v1/incidents/ if available
      try {
        const incidents = await listIncidents(signal);
        const derived: ActivityEvent[] = incidents.items.map((inc) => ({
          id: `inc-act-${inc.incidentId}`,
          kind: "analysis",
          title: `${inc.inputType.toUpperCase()} analysis recorded (${inc.incidentId})`,
          detail: inc.scamCategory ?? "Submitted for threat assessment",
          status: inc.threatSeverity,
          timestamp: inc.createdAt ?? new Date().toISOString(),
          resourcePath: `/app/incidents/${inc.incidentId}`,
          isDevPreview: inc.isDevPreview,
        }));
        return {
          data: derived,
          endpointAvailable: false,
          usingDevPreview: incidents.usingDevPreview,
          notice:
            "Dedicated /api/v1/activity audit feed is not yet mounted; displaying recorded incidents from /api/v1/incidents/.",
        };
      } catch {
        return {
          data: isDevPreviewEnabled() ? getDevPreviewActivity() : [],
          endpointAvailable: false,
          usingDevPreview: isDevPreviewEnabled(),
          notice: "Activity audit endpoint (/api/v1/activity) is awaiting backend deployment.",
        };
      }
    }
    throw error;
  }
}

export async function fetchUserSettings(
  signal?: AbortSignal
): Promise<EndpointLoadResult<UserSettings | null>> {
  try {
    const data = await apiRequest<UserSettings>("/api/v1/settings", { signal });
    return { data, endpointAvailable: true, usingDevPreview: false };
  } catch (error) {
    if (error instanceof ApiError && error.isUnavailableEndpoint) {
      return {
        data: null,
        endpointAvailable: false,
        usingDevPreview: false,
        notice:
          "Account & privacy settings persistence (/api/v1/settings) is not yet mounted on the backend. Changes cannot be saved remotely yet.",
      };
    }
    throw error;
  }
}

export async function updateUserSettings(
  payload: Partial<UserSettings>,
  signal?: AbortSignal
): Promise<UserSettings> {
  return apiRequest<UserSettings>("/api/v1/settings", {
    method: "PATCH",
    body: payload,
    signal,
  });
}
