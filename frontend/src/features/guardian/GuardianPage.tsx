import { useEffect, useState, type FormEvent } from "react";
import { Lock, Send, UserCheck, Users } from "lucide-react";
import { Link } from "react-router";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge, type SecurityTone } from "@/components/ui/StatusBadge";
import {
  createGuardianContact,
  fetchGuardianAlerts,
  fetchGuardianContacts,
  sendGuardianAlert,
} from "@/services/api/modules";
import type { GuardianAlertRecord, GuardianContact } from "@/services/api/types";

function consentTone(status: GuardianContact["consentStatus"]): SecurityTone {
  if (status === "authorized") return "safe";
  if (status === "pending") return "warning";
  return "danger";
}

export function GuardianPage() {
  const [contacts, setContacts] = useState<GuardianContact[]>([]);
  const [alerts, setAlerts] = useState<GuardianAlertRecord[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedContactId, setSelectedContactId] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendSuccess, setSendSuccess] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      fetchGuardianContacts(controller.signal),
      fetchGuardianAlerts(controller.signal),
    ])
      .then(([contactsRes, alertsRes]) => {
        setContacts(contactsRes.data);
        setAlerts(alertsRes.data);
        setNotice(contactsRes.notice ?? alertsRes.notice ?? null);
        const firstAuthorized = contactsRes.data.find((c) => c.consentStatus === "authorized");
        if (firstAuthorized) setSelectedContactId(firstAuthorized.id);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const authorizedContacts = contacts.filter((c) => c.consentStatus === "authorized");

  const handleDispatchAlert = async (e: FormEvent) => {
    e.preventDefault();
    setSendError(null);
    setSendSuccess(null);

    if (!selectedContactId) {
      setSendError("Select an authorized family contact first.");
      return;
    }
    if (alertMessage.trim().length < 5) {
      setSendError("Provide a short, factual alert message for your contact.");
      return;
    }

    setSending(true);
    try {
      const record = await sendGuardianAlert({
        contactId: selectedContactId,
        message: alertMessage.trim(),
      });
      setAlerts((prev) => [record, ...prev]);
      setAlertMessage("");
      setSendSuccess("Guardian alert relayed.");
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Unable to send Guardian alert.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="container" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
        <div>
          <span className="eyebrow">Authorized Protection</span>
          <h1 style={{ margin: "0.25rem 0 0", fontSize: "1.5rem", fontWeight: 600 }}>
            Family Guardian
          </h1>
        </div>
        <Link to="/app/guardian/contacts" className="btn btn-secondary btn-sm">
          Manage Trusted Contacts
        </Link>
      </div>

      <ServiceNotice
        tone="neutral"
        title="Consent & Privacy Boundary"
        detail="Family Guardian only shares alerts you explicitly initiate or authorize. ScamShield Sentinel never monitors phone calls, SMS inboxes, or private messages in the background."
      />

      {notice && (
        <ServiceNotice tone="warning" title="Guardian Backend Status" detail={notice} />
      )}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card padding="md">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.875rem" }}>
            <UserCheck size={17} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>Authorized Contacts</h2>
          </div>

          {!loading && contacts.length === 0 ? (
            <EmptyState
              icon={<Users size={20} />}
              title="No trusted contacts configured"
              description="Add a family member or trusted advisor with explicit consent before sending alert relays."
              action={
                <Link to="/app/guardian/contacts" className="btn btn-primary btn-sm">
                  Add trusted contact
                </Link>
              }
            />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
              {contacts.map((c) => (
                <div
                  key={c.id}
                  className="surface-subdued"
                  style={{
                    padding: "0.75rem 0.875rem",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "0.9375rem" }}>{c.name}</div>
                    <div style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
                      {c.relationship} · {c.channel}
                    </div>
                  </div>
                  <StatusBadge tone={consentTone(c.consentStatus)}>
                    {c.consentStatus.toUpperCase()}
                  </StatusBadge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding="md">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.875rem" }}>
            <Send size={17} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>Send Guardian Alert</h2>
          </div>

          <form onSubmit={handleDispatchAlert} style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
            <div>
              <label htmlFor="guardian-recipient" className="field-label">
                Authorized recipient
              </label>
              <select
                id="guardian-recipient"
                className="select"
                value={selectedContactId}
                onChange={(e) => setSelectedContactId(e.target.value)}
                disabled={authorizedContacts.length === 0}
              >
                {authorizedContacts.length === 0 ? (
                  <option value="">No authorized contacts available</option>
                ) : (
                  authorizedContacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.relationship})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="guardian-message" className="field-label">
                Alert summary
              </label>
              <textarea
                id="guardian-message"
                className="textarea"
                style={{ minHeight: "5.5rem" }}
                value={alertMessage}
                onChange={(e) => setAlertMessage(e.target.value)}
                placeholder="Describe the suspicious contact or payment request so your trusted contact can verify with you..."
                disabled={authorizedContacts.length === 0}
              />
            </div>

            {sendError && <ServiceNotice tone="danger" title="Alert not sent" detail={sendError} />}
            {sendSuccess && <ServiceNotice tone="neutral" title="Relay status" detail={sendSuccess} />}

            <Button
              type="submit"
              loading={sending}
              disabled={authorizedContacts.length === 0}
              style={{ alignSelf: "flex-start" }}
            >
              {sending ? "Sending alert..." : "Dispatch authorized alert"}
            </Button>
          </form>
        </Card>
      </div>

      <Card padding="md">
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
          <Lock size={17} aria-hidden="true" />
          <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>Alert History</h2>
        </div>
        {alerts.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--text-muted)" }}>
            No Family Guardian alerts have been dispatched.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {alerts.map((a) => (
              <div
                key={a.id}
                className="surface-subdued"
                style={{ padding: "0.75rem", display: "flex", justifyContent: "space-between", gap: "0.75rem" }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.875rem" }}>To: {a.contactName}</div>
                  <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>{a.summary}</div>
                </div>
                <StatusBadge tone={a.status === "sent" ? "safe" : a.status === "failed" ? "danger" : "neutral"}>
                  {a.status.toUpperCase()}
                </StatusBadge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export function GuardianContactsPage() {
  const [contacts, setContacts] = useState<GuardianContact[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [channel, setChannel] = useState("");
  const [alertPreference, setAlertPreference] =
    useState<GuardianContact["alertPreference"]>("high_and_critical");
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchGuardianContacts(controller.signal).then((res) => {
      setContacts(res.data);
      setNotice(res.notice ?? null);
    });
    return () => controller.abort();
  }, []);

  const handleAddContact = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !relationship.trim() || !channel.trim()) {
      setError("Name, relationship, and verified contact channel are required.");
      return;
    }
    if (!consentConfirmed) {
      setError("Explicit consent confirmation is required before adding a trusted contact.");
      return;
    }
    setSubmitting(true);
    try {
      const created = await createGuardianContact({
        name: name.trim(),
        relationship: relationship.trim(),
        channel: channel.trim(),
        alertPreference,
        consentConfirmed,
      });
      setContacts((prev) => [created, ...prev]);
      setName("");
      setRelationship("");
      setChannel("");
      setConsentConfirmed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save trusted contact.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
        <div>
          <span className="eyebrow">Family Guardian</span>
          <h1 style={{ margin: "0.25rem 0 0", fontSize: "1.5rem", fontWeight: 600 }}>
            Trusted Contacts & Consent
          </h1>
        </div>
        <Link to="/app/guardian" className="btn btn-secondary btn-sm">
          Back to Guardian Overview
        </Link>
      </div>

      {notice && <ServiceNotice tone="warning" title="Guardian Contacts Service" detail={notice} />}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card padding="md">
          <h2 style={{ margin: "0 0 1rem", fontSize: "1rem", fontWeight: 600 }}>Add Trusted Contact</h2>
          <form onSubmit={handleAddContact} style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
            <div>
              <label htmlFor="gc-name" className="field-label">Full name</label>
              <input id="gc-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="gc-rel" className="field-label">Authorized relationship</label>
              <input
                id="gc-rel"
                className="input"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                placeholder="e.g., Spouse, Parent, Adult Child"
              />
            </div>
            <div>
              <label htmlFor="gc-channel" className="field-label">Verified contact channel</label>
              <input
                id="gc-channel"
                className="input"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                placeholder="Email or verified phone"
              />
            </div>
            <div>
              <label htmlFor="gc-pref" className="field-label">Alert threshold preference</label>
              <select
                id="gc-pref"
                className="select"
                value={alertPreference}
                onChange={(e) => setAlertPreference(e.target.value as GuardianContact["alertPreference"])}
              >
                <option value="critical_only">Critical threats only</option>
                <option value="high_and_critical">High & Critical threats</option>
                <option value="all_suspicious">All suspicious assessments</option>
              </select>
            </div>
            <label style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem", fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
              <input
                type="checkbox"
                checked={consentConfirmed}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
                style={{ marginTop: 3 }}
              />
              <span>
                I confirm this contact has consented to receive scam escalation alerts and that no private data will be shared without authorization.
              </span>
            </label>
            {error && <ServiceNotice tone="danger" title="Contact not added" detail={error} />}
            <Button type="submit" loading={submitting} style={{ alignSelf: "flex-start" }}>
              {submitting ? "Saving..." : "Save trusted contact"}
            </Button>
          </form>
        </Card>

        <Card padding="md">
          <h2 style={{ margin: "0 0 1rem", fontSize: "1rem", fontWeight: 600 }}>Configured Contacts</h2>
          {contacts.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--text-muted)" }}>
              No contacts registered yet.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
              {contacts.map((c) => (
                <div
                  key={c.id}
                  className="surface-subdued"
                  style={{ padding: "0.75rem", display: "flex", justifyContent: "space-between", gap: "0.75rem" }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    <div style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
                      {c.relationship} · {c.channel} · {c.alertPreference.replaceAll("_", " ")}
                    </div>
                  </div>
                  <StatusBadge tone={consentTone(c.consentStatus)}>{c.consentStatus}</StatusBadge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
