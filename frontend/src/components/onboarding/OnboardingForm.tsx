"use client";

import { Field, Input } from "@sutra_ui/ui";
import { useSession } from "next-auth/react";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { submitOnboarding } from "@/app/onboarding/actions";
import SignInButton from "@/components/auth/SignInButton";
import { BusyButton, buttonClass, cx, pressTransitionClass } from "@/components/ui";
import { COMING_SOON_INTERESTS, STATES, TOPICS } from "@/constants/onboarding";
import { track } from "@/lib/analytics";
import { reloadTo } from "@/lib/navigation";
import { ROUTES } from "@/lib/routes";
import type { OnboardingField } from "@/lib/server-api";

/** Selection shows through fill and border only, so a chip never changes width. */
const chipClass = cx(
  pressTransitionClass,
  "inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line px-4 font-sans text-[14px] font-medium text-ink motion-safe:active:scale-[0.96] has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-paper has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-red",
);

/** Coming-soon Topics can't be chosen yet: a dashed, muted label, never a control. */
const soonPillClass =
  "inline-flex min-h-11 cursor-not-allowed select-none items-center rounded-full border border-dashed border-line px-4 font-sans text-[14px] font-medium text-muted";

const TOPIC_LIMIT = 3;
const SIGN_IN_AGAIN = "Please sign in again.";
const GENERIC_ERROR = "Something went wrong. Please try again.";
const NOT_REFRESHED =
  "Your edition was saved, but your session could not be refreshed. Please try again.";

const toggle = (list: string[], value: string, on: boolean) =>
  on ? [...list, value] : list.filter((item) => item !== value);

export default function OnboardingForm({
  missingFields,
}: {
  missingFields: OnboardingField[];
}) {
  const { update, status } = useSession();
  const askName = missingFields.includes("name");
  const askState = missingFields.includes("state");
  const askTopics = missingFields.includes("topics");
  const [name, setName] = useState("");
  const [state, setState] = useState("");
  const [stateSearch, setStateSearch] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // A retry after a failed session refresh must not save, or count, the answers twice.
  const saved = useRef(missingFields.length === 0);
  const signedOut = status === "unauthenticated";
  const filteredStates = STATES.filter((option) =>
    option.toLocaleLowerCase().includes(stateSearch.trim().toLocaleLowerCase()),
  );

  function chooseState(option: string) {
    setState(option);
    setStateSearch("");
  }

  /** Enter in the search picks the only match; it never submits a half-filled form. */
  function handleSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (filteredStates.length === 1) chooseState(filteredStates[0]);
  }

  /** The error to show, or "" once the answers are saved and the session says onboarded. */
  async function save(): Promise<string> {
    if (!saved.current) {
      const result = await submitOnboarding({
        ...(askName ? { name: name.trim() } : {}),
        ...(askState ? { state } : {}),
        ...(askTopics ? { topics } : {}),
      });
      if (result.error) return result.error;
      saved.current = true;
      track("onboarding_completed", {
        name_asked: askName,
        state_asked: askState,
        topic_count: topics.length,
      });
    }
    // Middleware reads the sign-in cookie: until it says onboarded, /read sends the reader back here.
    const session = await update({});
    return session?.user.onboarded ? "" : NOT_REFRESHED;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (status !== "authenticated") {
      setError(SIGN_IN_AGAIN);
      return;
    }
    if (askName && !name.trim()) {
      setError("Name is required.");
      return;
    }
    if (askState && !state) {
      setError("State is required.");
      return;
    }

    setSaving(true);
    const failure = await save().catch(() => GENERIC_ERROR);
    if (failure) {
      setError(failure);
      setSaving(false);
      return;
    }
    // A full load, so a prefetched redirect from before onboarding can't bring the reader back.
    reloadTo(ROUTES.read);
  }

  const message = error || (signedOut ? SIGN_IN_AGAIN : "");

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {askName && (
        <Field label="Name" required>
          <Input
            autoComplete="name"
            maxLength={100}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
      )}

      {askState && (
        <fieldset className="flex flex-col gap-3" aria-required="true">
          <legend className="font-sans text-[14px] font-semibold text-ink">
            State <span className="font-normal text-red">Required</span>
          </legend>
          <Field label="Search states">
            <Input
              type="search"
              autoComplete="off"
              placeholder="Search states"
              value={stateSearch}
              onChange={(event) => setStateSearch(event.target.value)}
              onKeyDown={handleSearchKey}
            />
          </Field>
          {filteredStates.length === 0 && (
            <p role="status" className="font-sans text-[13px] text-muted">
              No state matches &ldquo;{stateSearch.trim()}&rdquo;.
            </p>
          )}
          <div
            role="radiogroup"
            aria-label="State"
            aria-required="true"
            className="flex max-h-56 flex-wrap gap-2 overflow-y-auto"
          >
            {filteredStates.map((option) => (
              <label key={option} className={chipClass}>
                <input
                  type="radio"
                  name="state"
                  className="sr-only"
                  value={option}
                  checked={state === option}
                  onChange={() => chooseState(option)}
                />
                {option}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {askTopics && (
        <fieldset className="flex flex-col gap-3">
          <legend className="font-sans text-[14px] font-semibold text-ink">
            Topics <span className="font-normal text-muted">(optional, choose up to 3)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {TOPICS.map((topic) => (
              <label key={topic.value} className={chipClass}>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={topics.includes(topic.value)}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    if (checked && topics.length >= TOPIC_LIMIT) {
                      setError("Choose up to 3 topics.");
                      return;
                    }
                    setError("");
                    setTopics((current) => toggle(current, topic.value, checked));
                  }}
                />
                {topic.label}
              </label>
            ))}
          </div>
          <p id="coming-soon" className="font-sans text-[13px] text-muted">
            Coming soon
          </p>
          <ul aria-labelledby="coming-soon" className="flex flex-wrap gap-2">
            {COMING_SOON_INTERESTS.map((interest) => (
              <li key={interest.value} className={soonPillClass}>
                {interest.label}
                <span className="ml-2 text-[11px]">Soon</span>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      {message && (
        <p role="alert" className="font-sans text-[13px] text-red">
          {message}
        </p>
      )}
      {signedOut ? (
        <SignInButton
          location="onboarding"
          className={buttonClass({ variant: "action", fullWidth: true })}
          label="Sign in again"
        />
      ) : (
        <BusyButton
          type="submit"
          busy={saving}
          disabled={status !== "authenticated"}
          className={buttonClass({ variant: "action", fullWidth: true })}
        >
          Read today&apos;s edition
        </BusyButton>
      )}
    </form>
  );
}
