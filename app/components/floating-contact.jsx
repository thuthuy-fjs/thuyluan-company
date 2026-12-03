"use client";

import { useEffect, useState } from "react";
import { Phone } from "lucide-react";
import { company } from "../data";
import { editableImage } from "../editor-content";

export default function FloatingContact() {
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.siteHydrated = "true";
    const footer = document.querySelector(".site-footer");
    if (!footer) return;

    const observer = new IntersectionObserver(
      ([entry]) => setFooterVisible(entry.isIntersecting),
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      className={`floating-contact${footerVisible ? " is-hidden" : ""}`}
      aria-label="Liên hệ nhanh"
    >
      <a
        className="floating-zalo"
        href={company.zalo}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat Zalo với Thúy Luân"
        title="Chat Zalo với Thúy Luân"
      >
        <img src={editableImage("/assets/zalo.png")} alt="Zalo" width="300" height="300" />
        <span className="floating-zalo-label">Chat Zalo</span>
      </a>
      <a
        className="floating-phone"
        href={`tel:${company.phone}`}
        aria-label={`Gọi ${company.phoneDisplay}`}
      >
        <span className="floating-phone-icon">
          <Phone size={20} fill="currentColor" />
        </span>
      </a>
    </nav>
  );
}
