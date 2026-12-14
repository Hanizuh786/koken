import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta({
  title: "Free HNB OEM Brief Template (Copy and Send)",
  description:
    "A free HNB OEM brief template for brand owners and importers: market, flavours, volume, packaging, compliance and logistics. Copy it and send it to KOKEN.",
  path: "/resources/hnb-oem-brief-template",
});

const sections: { title: string; why: string; items: string[] }[] = [
  {
    title: "1. Company and market",
    why: "We check the market rules before we quote, so the price is real and not a guess.",
    items: ["Company name, country of registration and website", "Destination country or countries", "Sales channel: retail, wholesale, duty free or online", "Any import licence you hold, or the stage it has reached"],
  },
  {
    title: "2. Product",
    why: "Flavour and device choice decides which sticks we can produce for you.",
    items: ["Product type: tobacco sticks, herbal sticks, granules, devices or a mix", "Flavours or flavour directions you want", "Number of SKUs in the first order", "The device your sticks must fit"],
  },
  {
    title: "3. Volume and timing",
    why: "Minimum order quantity, price and lead time all depend on volume.",
    items: ["First order quantity, in sticks or cartons", "Expected monthly volume after launch", "Target launch date"],
  },
  {
    title: "4. Packaging and artwork",
    why: "Pack format and artwork are the slowest part of a private-label programme.",
    items: ["Pack format: stick count per pack, packs per carton", "Own brand name, or KOKEN brand", "Artwork ready, or you need design support", "Health warnings and local language supplied"],
  },
  {
    title: "5. Compliance and logistics",
    why: "A complete list of documents avoids a delay at customs.",
    items: ["Documents you need from us: licence, spec sheet, SDS, certificate of origin", "Labelling or registration steps in your market", "Shipping terms: EXW, FOB, CIF or DAP", "Destination port or airport"],
  },
];

export default function OemBriefTemplatePage() {
  return (
    <main>
      <section className="pageHero sectionPad">
        <Breadcrumbs items={[{ name: "OEM brief template", path: "/resources/hnb-oem-brief-template" }]} />
        <p className="eyebrow">Free resource · no sign-up</p>
        <h1>HNB OEM brief template.</h1>
        <div className="answerBox">
          <p>
            A complete OEM brief gets you a useful quote in one reply instead of five emails. This template lists the eight
            things a heat-not-burn manufacturer needs: company, market, product, volume, packaging, compliance, logistics
            and deadline. Copy it, fill it in and send it to KOKEN.
          </p>
        </div>
        <p>
          <a className="linkButton primary" href="/downloads/hnb-oem-brief-template.txt" download>Download the template</a>{" "}
          <Link className="linkButton light" href="/quote">Or send a quote request</Link>
        </p>
      </section>
      <section className="sectionPad">
        <div className="sectionHead">
          <p className="eyebrow">What to include</p>
          <h2>Eight sections, one page.</h2>
          <p>Write “not decided yet” where you are unsure. An honest gap is better than a missing line.</p>
        </div>
        <div className="briefGrid">
          {sections.map((section) => (
            <div className="contentCard" key={section.title}>
              <h3>{section.title}</h3>
              <p>{section.why}</p>
              <ul>
                {section.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <section className="sectionPad">
        <div className="contentCard">
          <h2>Copy this and fill it in</h2>
          <pre className="briefCopy">{`1. COMPANY
Company name:
Country of registration:
Contact name and role:
Email / WhatsApp:

2. MARKET
Destination country or countries:
Sales channel:
Import licence held or in progress:
Product rules we must follow:

3. PRODUCT
Product type:
Flavours wanted:
Number of SKUs for the first order:
Device the sticks must fit:

4. VOLUME AND TIMING
First order quantity:
Expected monthly volume after launch:
Target launch date:

5. PACKAGING AND ARTWORK
Pack format:
Own brand or KOKEN brand:
Artwork ready:
Health warnings and local language supplied:

6. COMPLIANCE
Documents needed from KOKEN:
Labelling or registration steps in my market:

7. LOGISTICS
Shipping terms:
Destination port or airport:

8. DECISION
What decides the order for you:
Deadline for the proposal:`}</pre>
          <p>
            Send it to the sales team through the <Link href="/quote">quote request form</Link>, or read{" "}
            <Link href="/insights/how-to-write-an-hnb-oem-brief">how to write an HNB OEM brief</Link> and{" "}
            <Link href="/insights/how-to-choose-an-hnb-manufacturer">how to choose an HNB manufacturer</Link> first.
          </p>
        </div>
      </section>
    </main>
  );
}
