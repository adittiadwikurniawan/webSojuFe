"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { errMsg } from "./format";
import type { CmsContent, ContactForm, TextForm } from "./types";
import { useToast } from "@/components/feedback/ToastProvider";

type Params = {
  headlineContent: CmsContent;
  aboutContent: CmsContent;
  contactContent: CmsContent;
  loadData: () => Promise<void>;
  setNotice: (msg: string) => void;
};

/** Modal edit Headline Beranda, Tentang Kami, dan Kontak — dipindah apa adanya dari halaman asli. */
export function useContentEditors({ headlineContent, aboutContent, contactContent, loadData, setNotice }: Params) {
  const toast = useToast();
  // Headline modal
  const [headlineModalOpen, setHeadlineModalOpen] = useState(false);
  const [headlineForm, setHeadlineForm] = useState<TextForm>({ judul: "", subJudul: "", deskripsi: "" });
  const [savingHeadline, setSavingHeadline] = useState(false);
  const [headlineError, setHeadlineError] = useState("");

  // Tentang Kami modal
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [aboutForm, setAboutForm] = useState<TextForm>({ judul: "", subJudul: "", deskripsi: "" });
  const [savingAbout, setSavingAbout] = useState(false);
  const [aboutError, setAboutError] = useState("");

  // Kontak modal
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactForm, setContactForm] = useState<ContactForm>({ telepon: "", email: "", alamat: "" });
  const [savingContact, setSavingContact] = useState(false);
  const [contactError, setContactError] = useState("");

  // Open & Save Headline
  const openHeadlineModal = () => {
    setHeadlineError("");
    if (headlineContent) {
      setHeadlineForm({
        judul: headlineContent.judul || "",
        subJudul: headlineContent.subJudul || "",
        deskripsi: headlineContent.konten || "",
      });
    } else {
      setHeadlineForm({ judul: "", subJudul: "", deskripsi: "" });
    }
    setHeadlineModalOpen(true);
  };

  const saveHeadline = async () => {
    if (!headlineForm.judul.trim()) {
      setHeadlineError("Judul wajib diisi sebelum disimpan.");
      return;
    }
    setHeadlineError("");
    setSavingHeadline(true);
    try {
      await api.cms.updateContent("headline_beranda", {
        judul: headlineForm.judul,
        subJudul: headlineForm.subJudul,
        konten: headlineForm.deskripsi,
      });
      setHeadlineModalOpen(false);
      loadData();
      toast.success("Headline beranda tersimpan");
    } catch (error) {
      const msg = errMsg(error, "Gagal menyimpan headline. Silakan coba lagi.");
      setHeadlineError(msg);
      setNotice(msg);
    } finally {
      setSavingHeadline(false);
    }
  };

  // Open & Save Tentang Kami
  const openAboutModal = () => {
    setAboutError("");
    if (aboutContent) {
      setAboutForm({
        judul: aboutContent.judul || "",
        subJudul: aboutContent.subJudul || "",
        deskripsi: aboutContent.konten || "",
      });
    } else {
      setAboutForm({ judul: "Tentang Kami", subJudul: "", deskripsi: "" });
    }
    setAboutModalOpen(true);
  };

  const saveAbout = async () => {
    if (!aboutForm.judul.trim()) {
      setAboutError("Judul wajib diisi sebelum disimpan.");
      return;
    }
    setAboutError("");
    setSavingAbout(true);
    try {
      await api.cms.updateContent("tentang_kami", {
        judul: aboutForm.judul,
        subJudul: aboutForm.subJudul,
        konten: aboutForm.deskripsi,
      });
      setAboutModalOpen(false);
      loadData();
      toast.success("Konten Tentang Kami tersimpan");
    } catch (error) {
      const msg = errMsg(error, "Gagal menyimpan konten Tentang Kami. Silakan coba lagi.");
      setAboutError(msg);
      setNotice(msg);
    } finally {
      setSavingAbout(false);
    }
  };

  // Open & Save Kontak
  const openContactModal = () => {
    setContactError("");
    if (contactContent) {
      setContactForm({
        telepon: contactContent.judul || "",
        email: contactContent.subJudul || "",
        alamat: contactContent.konten || "",
      });
    } else {
      setContactForm({ telepon: "", email: "", alamat: "" });
    }
    setContactModalOpen(true);
  };

  const saveContact = async () => {
    if (!contactForm.telepon.trim() && !contactForm.email.trim() && !contactForm.alamat.trim()) {
      setContactError("Isi setidaknya satu informasi kontak sebelum menyimpan.");
      return;
    }
    if (contactForm.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactForm.email.trim())) {
      setContactError("Format email belum valid. Periksa kembali alamat email.");
      return;
    }
    setContactError("");
    setSavingContact(true);
    try {
      await api.cms.updateContent("kontak", {
        judul: contactForm.telepon,
        subJudul: contactForm.email,
        konten: contactForm.alamat,
      });
      setContactModalOpen(false);
      loadData();
      toast.success("Informasi kontak tersimpan");
    } catch (error) {
      const msg = errMsg(error, "Gagal menyimpan informasi kontak. Silakan coba lagi.");
      setContactError(msg);
      setNotice(msg);
    } finally {
      setSavingContact(false);
    }
  };

  return {
    headlineModalOpen, setHeadlineModalOpen, headlineForm, setHeadlineForm, savingHeadline, headlineError, setHeadlineError, openHeadlineModal, saveHeadline,
    aboutModalOpen, setAboutModalOpen, aboutForm, setAboutForm, savingAbout, aboutError, setAboutError, openAboutModal, saveAbout,
    contactModalOpen, setContactModalOpen, contactForm, setContactForm, savingContact, contactError, setContactError, openContactModal, saveContact,
  };
}

export type ContentEditors = ReturnType<typeof useContentEditors>;
