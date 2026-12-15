import "@testing-library/jest-dom/vitest";
import { vi, afterEach } from "vitest";
import "@client/i18n/i18n";

// Mock Contacts Picker API and html2canvas globally
if (typeof window !== "undefined") {
  window.isSecureContext = true;
  window.ContactsManager = class ContactsManager {};
  if (typeof navigator !== "undefined") {
    navigator.contacts = {
      select: vi.fn().mockResolvedValue([]),
      getProperties: vi.fn().mockResolvedValue(["name", "tel"]),
    };
  }

  // Restore clean Contacts Picker mocks after every test to prevent leaks across tests
  afterEach(() => {
    window.isSecureContext = true;
    window.ContactsManager = class ContactsManager {};
    if (typeof navigator !== "undefined") {
      navigator.contacts = {
        select: vi.fn().mockResolvedValue([]),
        getProperties: vi.fn().mockResolvedValue(["name", "tel"]),
      };
    }
  });

  window.html2canvas = async () => ({
    toBlob: (cb) => cb(new Blob(["mock-img"], { type: "image/png" })),
    toDataURL: () => "data:image/png;base64,mock",
  });

  window.jspdf = {
    jsPDF: class {
      constructor() {
        this.internal = {
          pageSize: {
            getWidth: () => 595,
            getHeight: () => 842,
          },
        };
      }
      setFillColor() {}
      rect() {}
      setFont() {}
      setFontSize() {}
      setTextColor() {}
      setDrawColor() {}
      text() {}
      addPage() {}
      save() {}
    },
  };
}

