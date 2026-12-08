"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { isDemoPreviewSession } from "@/lib/demo-preview";
import { AboutModal } from "./AboutModal";
import { Button } from "./Button";
import { CmsHeader } from "./CmsHeader";
import { CmsSkeleton } from "./CmsSkeleton";
import { CmsStats } from "./CmsStats";
import { CmsTabs, type CmsTab } from "./CmsTabs";
import { ContactModal } from "./ContactModal";
import { ContentTab } from "./ContentTab";
import { HeadlineModal } from "./HeadlineModal";
import { Icon } from "./Icon";
import { MenuTab } from "./MenuTab";
import { MenuStudioDrawer } from "./MenuStudioDrawer";
import { ProductModal } from "./ProductModal";
import type { Product } from "./types";
import { useCmsData } from "./useCmsData";
import { useContentEditors } from "./useContentEditors";
import { useProductEditor } from "./useProductEditor";
import { StatePanel } from "@/components/feedback/StatePanel";

/** Logic CMS (muat konten, bintang unggulan, edit konten, kelola menu) dari kode teman; tampilannya memakai komponen di atas. */
export function CmsView() {
  const [activeTab, setActiveTab] = useState<CmsTab>("menu");
  const [isSuperAdmin, setIsSuperAdmin] = useState(true);
  const [studioProduct, setStudioProduct] = useState<Product | null>(null);
  const data = useCmsData();

  useEffect(() => {
    let active = true;
    if (isDemoPreviewSession()) {
      setIsSuperAdmin(true);
      return;
    }
    api.auth
      .getMe()
      .then((res) => {
        if (active) setIsSuperAdmin(res.data?.peran === "SUPER_ADMIN");
      })
      .catch(() => {
        if (active) setIsSuperAdmin(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const editors = useContentEditors({
    headlineContent: data.headlineContent,
    aboutContent: data.aboutContent,
    contactContent: data.contactContent,
    loadData: data.loadData,
    setNotice: data.setNotice,
  });
  const product = useProductEditor({ loadData: data.loadData });

  if (data.loading) {
    return (
      <>
        <CmsSkeleton />
      </>
    );
  }

  return (
    <>
      {data.loadError ? (
        <StatePanel kind="gagal-memuat" subject="Menu & Tampilan Toko" description="Pastikan koneksi dan sesi masuk Anda aktif, lalu coba muat ulang data. Konten yang sudah tersimpan tidak hilang." onRetry={data.loadData} />
      ) : (
      <div className="flex flex-col gap-6">
        <CmsHeader />
        <CmsStats menuCount={data.products.length} starredCount={data.starredIds.length} contact={data.contactContent} />
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap justify-end gap-2">
            <Link
              href="/customer"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-3.5 text-[12.5px] font-bold text-ink shadow-btn transition hover:bg-app"
            >
              Lihat Halaman Customer
              <Icon name="external" size={15} stroke={2} />
            </Link>
            {isSuperAdmin ? (
              <Button
                size="sm"
                icon="plus"
                onClick={() => product.openProductModal()}
              >
                Tambah Menu
              </Button>
            ) : (
              <span className="inline-flex h-9 items-center rounded-xl border border-amber-200 bg-amber-50 px-3 text-[12.5px] font-semibold text-amber-800">
                Mode Admin: ubah foto, varian &amp; deskripsi (harga dikunci)
              </span>
            )}
          </div>
          <CmsTabs value={activeTab} onChange={setActiveTab} menuCount={data.products.length} />
        </div>

        {activeTab === "content" ? (
          <ContentTab
            headline={data.headlineContent}
            about={data.aboutContent}
            contact={data.contactContent}
            heroBanners={data.heroBanners}
            onHeroBannersSaved={data.setHeroBanners}
            onEditHeadline={editors.openHeadlineModal}
            onEditAbout={editors.openAboutModal}
            onEditContact={editors.openContactModal}
          />
        ) : (
          <MenuTab
            products={data.products}
            starredIds={data.starredIds}
            canDelete={isSuperAdmin}
            onToggleStar={data.toggleStar}
            onOpenStudio={(p) => setStudioProduct(p)}
            onEdit={(p) => product.openProductModal(p)}
            onDelete={data.deleteProduct}
          />
        )}
      </div>
      )}

      <HeadlineModal open={editors.headlineModalOpen} onClose={() => editors.setHeadlineModalOpen(false)} form={editors.headlineForm} onForm={editors.setHeadlineForm} saving={editors.savingHeadline} error={editors.headlineError} onClearError={() => editors.setHeadlineError("")} onSave={editors.saveHeadline} />
      <AboutModal open={editors.aboutModalOpen} onClose={() => editors.setAboutModalOpen(false)} form={editors.aboutForm} onForm={editors.setAboutForm} saving={editors.savingAbout} error={editors.aboutError} onClearError={() => editors.setAboutError("")} onSave={editors.saveAbout} />
      <ContactModal open={editors.contactModalOpen} onClose={() => editors.setContactModalOpen(false)} form={editors.contactForm} onForm={editors.setContactForm} saving={editors.savingContact} error={editors.contactError} onClearError={() => editors.setContactError("")} onSave={editors.saveContact} />
      <ProductModal editor={product} canEditPrice={isSuperAdmin} />
      <MenuStudioDrawer
        product={studioProduct}
        isSuperAdmin={isSuperAdmin}
        onClose={() => setStudioProduct(null)}
        onUpdated={data.loadData}
      />
      {data.confirmDialog}
    </>
  );
}
