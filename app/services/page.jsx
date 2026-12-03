import { Check } from "lucide-react";
import { PageIntro, Eyebrow, ButtonLink } from "../components/site";
import { process } from "../data";
import { pageText } from "../editor-fields";
import ServiceDetailSlider from "../components/service-detail-slider";
import { services } from "../services-data";
import { editorContent } from "../editor-content";
import { sortItems } from "../site-customization";
import OrderedMain from "../components/ordered-main";
export const metadata = { title: "Giải pháp cung ứng suất ăn doanh nghiệp" };
export default function ServicesPage() {
  return (
    <OrderedMain
      id="top"
      page="services"
      order={editorContent.layout?.sections?.services}
    >
      <PageIntro
        eyebrow="DỊCH VỤ CUNG ỨNG"
        descriptionEditorId="solutions.intro.description"
        title={
          <>
            <span data-editor-id="solutions.hero.line1">
              {pageText["solutions.hero.line1"]}
            </span>
            <br />
            <span data-editor-id="solutions.hero.line2">
              {pageText["solutions.hero.line2"]}
            </span>
          </>
        }
      >
        {pageText["solutions.intro.description"]}
      </PageIntro>
      <div
        className="wrap"
        data-layout-section="details"
        data-theme-block="services.details"
        data-layout-group="services.details"
      >
        {sortItems(
          services,
          editorContent.layout?.items?.["services.details"],
          (service) => service.id,
        ).map((s, index) => (
          <section
            id={s.id}
            key={s.id}
            className="service-detail"
            data-layout-item={s.id}
          >
            <ServiceDetailSlider group={s.group} title={s.title} />
            <div>
              <Eyebrow>GIẢI PHÁP {String(index + 1).padStart(2, "0")}</Eyebrow>
              <h2 data-editor-id={`services.${s.id}.title`}>{s.title}</h2>
              <p data-editor-id={`services.${s.id}.description`}>
                {s.description}
              </p>
              <ul>
                {s.items.map((x, index) => (
                  <li
                    key={index}
                    data-editor-id={`services.${s.id}.items.${index}`}
                  >
                    <Check size={17} />
                    {x}
                  </li>
                ))}
              </ul>
              <ButtonLink href="/contacts/" className="dark">
                Trao đổi phương án phù hợp
              </ButtonLink>
            </div>
          </section>
        ))}
      </div>
      <section
        className="section process-section"
        data-layout-section="process"
        data-theme-block="services.process"
      >
        <div className="wrap">
          <Eyebrow>TỪ NHU CẦU ĐẾN HỢP TÁC</Eyebrow>
          <h2>{pageText["solutions.process.heading"]}</h2>
          <div className="process-grid" data-layout-group="shared.process">
            {sortItems(
              process,
              editorContent.layout?.items?.["shared.process"],
              (step) => step[0],
            ).map(([n, t, d], index) => (
              <div className="process-step" key={n} data-layout-item={n}>
                <div className="step-top">
                  <span data-layout-number>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </OrderedMain>
  );
}
