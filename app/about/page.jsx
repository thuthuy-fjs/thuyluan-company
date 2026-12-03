import { ArrowUpRight, Eye, Target } from "lucide-react";
import { PageIntro, Eyebrow } from "../components/site";
import { company } from "../data";
import { editableImage } from "../editor-content";
import { pageText } from "../editor-fields";
import Certifications from "../components/certifications";
import AboutIntroSlider from "../components/about-intro-slider";
import GalleryCategoryShowcase from "../components/gallery-category-showcase";
import ProcessingSteps from "../components/processing-steps";
import CoreValuesBoard from "../components/core-values-board";
import OrderedMain from "../components/ordered-main";
import { editorContent } from "../editor-content";
export const metadata = { title: "Về Thúy Luân" };
export default function AboutPage() {
  return (
    <OrderedMain id="top" page="about" order={editorContent.layout?.sections?.about}>
      <PageIntro
        eyebrow="VỀ THÚY LUÂN"
        title={
          <>
            <span data-editor-id="about.hero.line1">{pageText["about.hero.line1"]}</span>
            <br />
            <span data-editor-id="about.hero.line2">{pageText["about.hero.line2"]}</span>
          </>
        }
      >
        {pageText["about.intro.description"]}
      </PageIntro>
      <section className="about-intro wrap" data-layout-section="intro" data-theme-block="about.intro">
        <AboutIntroSlider />
        <div>
          <Eyebrow>CHẤT LƯỢNG TẠO NÊN THƯƠNG HIỆU</Eyebrow>
          <h2>
            {pageText["about.intro.heading1"]}
            <br />
            {pageText["about.intro.heading2"]}
          </h2>
          <p>
            {company.legalName} xây dựng dịch vụ từ nhu cầu thực tế của doanh
            nghiệp: một bữa ăn phù hợp với người lao động và một phương án phục
            vụ thuận lợi cho hoạt động hằng ngày.
          </p>
          <p>
            Chúng tôi mong muốn lắng nghe yêu cầu về thực đơn, ngân sách, ca làm
            việc và điều kiện phục vụ để cùng đối tác xây dựng cách phối hợp rõ
            ràng.
          </p>
          <div className="about-facts">
            <div>
              <strong data-editor-id="about.facts.foundedYear">{pageText["about.facts.foundedYear"]}</strong>
              <small>Năm thành lập</small>
            </div>
            <div>
              <strong data-editor-id="about.facts.menuCount">{pageText["about.facts.menuCount"]}</strong>
              <small>Mẫu suất ăn</small>
            </div>
            <div>
              <strong data-editor-id="about.facts.serviceArea">{pageText["about.facts.serviceArea"]}</strong>
              <small>Khu vực hoạt động</small>
            </div>
          </div>
        </div>
      </section>
      <section className="org-chart wrap" aria-labelledby="org-chart-title" data-layout-section="organization" data-theme-block="about.organization">
        <div className="core-values-heading">
          <Eyebrow editorId="about.organization.eyebrow">{pageText["about.organization.eyebrow"]}</Eyebrow>
          <h2 id="org-chart-title">
            <span data-editor-id="about.organization.heading1">{pageText["about.organization.heading1"]}</span>
            <br />
            <span data-editor-id="about.organization.heading2">{pageText["about.organization.heading2"]}</span>
          </h2>
          <p data-editor-id="about.organization.description">
            {pageText["about.organization.description"]}
          </p>
        </div>
        <figure className="org-chart-figure">
          <a href={editableImage("/assets/document-organization.png")} target="_blank" rel="noopener noreferrer">
            <img
              src={editableImage("/assets/document-organization.png")}
              alt="Sơ đồ tổ chức công ty Thúy Luân từ Tổng giám đốc đến các phòng và tổ vận hành"
              width="1536"
              height="1024"
              loading="lazy"
            />
          </a>
          <figcaption>Mở ảnh để xem sơ đồ kích thước đầy đủ</figcaption>
        </figure>
      </section>
      <section className="mission-vision wrap" aria-labelledby="mission-vision-title" data-layout-section="mission" data-theme-block="about.mission">
        <div className="mission-vision-heading">
          <h2 id="mission-vision-title">Sứ mệnh &amp; Tầm nhìn</h2>
        </div>
        <div className="mission-vision-grid">
          <article className="mission-vision-card">
            <div className="mission-vision-card-heading">
              <span className="mission-vision-icon" aria-hidden="true">
                <Target size={24} strokeWidth={2} />
              </span>
              <h3>Sứ mệnh</h3>
            </div>
            <p data-editor-id="about.mission">
              {pageText["about.mission"]}
            </p>
          </article>
          <article className="mission-vision-card">
            <div className="mission-vision-card-heading">
              <span className="mission-vision-icon" aria-hidden="true">
                <Eye size={24} strokeWidth={2} />
              </span>
              <h3>Tầm nhìn</h3>
            </div>
            <p data-editor-id="about.vision">
              {pageText["about.vision"]}
            </p>
          </article>
        </div>
      </section>
      <section className="core-values wrap" aria-labelledby="core-values-title" data-layout-section="values" data-theme-block="about.values">
        <div className="core-values-heading">
          <Eyebrow>GIÁ TRỊ CỐT LÕI</Eyebrow>
          <h2 id="core-values-title" data-editor-id="about.values.heading">{pageText["about.values.heading"]}</h2>
          <p data-editor-id="about.values.description">
            {pageText["about.values.description"]}
          </p>
        </div>
        <CoreValuesBoard />
      </section>
      <section
        id="quy-trinh-thiet-lap-bep"
        className="kitchen-layout wrap"
        aria-labelledby="kitchen-layout-title"
        data-layout-section="kitchen"
        data-theme-block="about.kitchen"
      >
        <div className="core-values-heading">
          <Eyebrow editorId="about.kitchen.eyebrow">{pageText["about.kitchen.eyebrow"]}</Eyebrow>
          <h2 id="kitchen-layout-title">
            <span data-editor-id="about.kitchen.heading1">{pageText["about.kitchen.heading1"]}</span>
            <br />
            <span data-editor-id="about.kitchen.heading2">{pageText["about.kitchen.heading2"]}</span>
          </h2>
          <p data-editor-id="about.kitchen.description">
            {pageText["about.kitchen.description"]}
          </p>
        </div>
        <ol className="kitchen-layout-steps" aria-label="Năm bước thiết lập bếp">
          {[1, 2, 3, 4, 5].map((step) => (
            <li key={step}>
              <span className="kitchen-layout-step-number" aria-hidden="true" data-editor-id={`about.kitchen.step${step}.number`}>{pageText[`about.kitchen.step${step}.number`]}</span>
              <div>
                <h3 data-editor-id={`about.kitchen.step${step}.title`}>{pageText[`about.kitchen.step${step}.title`]}</h3>
                <p data-editor-id={`about.kitchen.step${step}.description`}>{pageText[`about.kitchen.step${step}.description`]}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <ProcessingSteps layoutId="processing" themeBlock="about.processing" />
      <Certifications layoutId="certificates" themeBlock="about.certificates" />
      <section className="section wrap gallery-section" data-layout-section="gallery" data-theme-block="about.gallery">
        <div className="section-heading">
          <div>
            <Eyebrow>TỪ NHỮNG ĐIỀU THỰC TẾ</Eyebrow>
            <h2>
              Nhìn gần hơn.
              <br />
              Tin tưởng nhiều hơn.
            </h2>
          </div>
          <a href="/galleries/" className="text-link">
            Khám phá thư viện hình ảnh
            <ArrowUpRight size={18} />
          </a>
        </div>
        <GalleryCategoryShowcase homePage />
      </section>
    </OrderedMain>
  );
}
