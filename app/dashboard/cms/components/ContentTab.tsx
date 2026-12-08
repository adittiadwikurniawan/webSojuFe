import type { HeroBannerSlideItem } from "@/lib/api";
import { AboutCard } from "./AboutCard";
import { ContactCard } from "./ContactCard";
import { HeadlineCard } from "./HeadlineCard";
import { HeroBannersCard } from "./HeroBannersCard";
import type { CmsContent } from "./types";

type ContentTabProps = {
  headline: CmsContent;
  about: CmsContent;
  contact: CmsContent;
  heroBanners: HeroBannerSlideItem[];
  onHeroBannersSaved: (slides: HeroBannerSlideItem[]) => void;
  onEditHeadline: () => void;
  onEditAbout: () => void;
  onEditContact: () => void;
};

export function ContentTab({
  headline,
  about,
  contact,
  heroBanners,
  onHeroBannersSaved,
  onEditHeadline,
  onEditAbout,
  onEditContact,
}: ContentTabProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.45fr_1fr]">
        <HeadlineCard content={headline} onEdit={onEditHeadline} />
        <div className="flex flex-col gap-5">
          <AboutCard content={about} onEdit={onEditAbout} />
          <ContactCard content={contact} onEdit={onEditContact} />
        </div>
      </div>
      <HeroBannersCard
        key={heroBanners.map((b) => b.id).join(",")}
        initialSlides={heroBanners}
        onSaved={onHeroBannersSaved}
      />
    </div>
  );
}
