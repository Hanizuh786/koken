"use client";
import { useState } from "react";

type Props = {
  save: (formData: FormData) => Promise<void>;
  submit: (formData: FormData) => Promise<void>;
  projectId?: string;
  defaults?: {
    category?: string;
    services?: string[];
    targetJurisdiction?: string;
    estimatedAnnualVolume?: number | null;
    timeline?: string;
    regulatoryNotes?: string;
    contactName?: string;
    contactRole?: string;
    notes?: string;
  };
  services: string[];
  categories: string[];
};

const STEPS = ["Company and market", "Manufacturing need", "Volume and timing"];

// Three-step OEM brief. All fields stay in the DOM so both buttons send a complete payload.
export default function ProjectWizard({ save, submit, projectId, defaults = {}, services, categories }: Props) {
  const [step, setStep] = useState(0);
  const [serviceList, setServiceList] = useState<string[]>(defaults.services ?? []);

  const toggle = (name: string) =>
    setServiceList((current) => (current.includes(name) ? current.filter((item) => item !== name) : [...current, name]));

  return (
    <form className="hubForm hubWizard" aria-label="OEM project brief">
      {projectId && <input type="hidden" name="projectId" value={projectId} />}

      <ol className="hubStepper" aria-label="Progress">
        {STEPS.map((label, index) => (
          <li key={label} aria-current={index === step ? "step" : undefined} className={index === step ? "on" : index < step ? "done" : ""}>
            <span>{index + 1}</span>{label}
          </li>
        ))}
      </ol>

      <fieldset hidden={step !== 0} className="hubFieldset">
        <legend>Company and market</legend>
        <label className="hubField"><span>Contact name <em aria-hidden="true">*</em></span><input name="contactName" required defaultValue={defaults.contactName} autoComplete="name" /></label>
        <label className="hubField"><span>Contact role</span><input name="contactRole" defaultValue={defaults.contactRole} /></label>
        <label className="hubField"><span>Target jurisdiction <em aria-hidden="true">*</em></span><input name="targetJurisdiction" required defaultValue={defaults.targetJurisdiction} placeholder="Country or customs territory" /></label>
        <label className="hubField">
          <span>Regulatory requirements you already know about</span>
          <textarea name="regulatoryNotes" rows={4} defaultValue={defaults.regulatoryNotes} placeholder="Licences, labelling rules, registration steps, health warning format" />
        </label>
      </fieldset>

      <fieldset hidden={step !== 1} className="hubFieldset">
        <legend>Manufacturing need</legend>
        <label className="hubField">
          <span>Project category <em aria-hidden="true">*</em></span>
          <select name="category" required defaultValue={defaults.category ?? ""}>
            <option value="" disabled>Select a category</option>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <div className="hubChecks">
          <p>Manufacturing services <em aria-hidden="true">*</em></p>
          {services.map((service) => (
            <label key={service} className="hubCheck">
              <input type="checkbox" name="services" value={service} checked={serviceList.includes(service)} onChange={() => toggle(service)} />
              <span>{service}</span>
            </label>
          ))}
          {serviceList.length === 0 && <small>Choose at least one service.</small>}
        </div>
        <label className="hubField">
          <span>Project notes</span>
          <textarea name="notes" rows={4} defaultValue={defaults.notes} placeholder="Flavours, stick format, pack format, device target, artwork status" />
        </label>
      </fieldset>

      <fieldset hidden={step !== 2} className="hubFieldset">
        <legend>Volume and timing</legend>
        <label className="hubField"><span>Estimated annual volume (sticks)</span><input name="estimatedAnnualVolume" type="number" min={1} defaultValue={defaults.estimatedAnnualVolume ?? undefined} /></label>
        <label className="hubField"><span>Preferred timeline</span><input name="timeline" defaultValue={defaults.timeline} placeholder="For example: production in Q3 2027" /></label>
        <p className="hubSmall">
          Submitting sends the brief to business verification and technical review. You can follow every stage on the project page.
        </p>
      </fieldset>

      <div className="hubWizardActions">
        <button type="button" className="linkButton light" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        {step < STEPS.length - 1 && <button type="button" className="linkButton primary" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>Next</button>}
        <button type="submit" formAction={save} className="linkButton light">Save draft</button>
        <button type="submit" formAction={submit} className="submitButton">Submit for review</button>
      </div>
      <p className="hubSmall">Reference numbers are issued automatically. A draft is private to your company.</p>
    </form>
  );
}
