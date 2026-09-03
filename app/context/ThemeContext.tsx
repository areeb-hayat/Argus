// argus/app/context/ThemeContext.tsx
'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

type Theme = 'light' | 'dark';
type ToastType = 'success' | 'error' | 'warning' | 'info';
type CardCharacter = 'authoritative' | 'creative' | 'informative' | 'interactive' | 'neutral' | 'urgent' | 'completed';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface CardCharacterColors {
  bg: string;
  text: string;
  border: string;
  accent: string;
  hoverBg: string;
  iconColor: string;
}

interface CardCharacterSet {
  authoritative: CardCharacterColors;
  creative: CardCharacterColors;
  informative: CardCharacterColors;
  interactive: CardCharacterColors;
  neutral: CardCharacterColors;
  urgent: CardCharacterColors;
  completed: CardCharacterColors;
}

interface ThemeColors {
  paperTexture: string;
  paperBg: string;
  paperOverlay: string;
  cardCharacters: CardCharacterSet;
  background: string;
  backgroundGradient: string;
  cardBg: string;
  cardBgHover: string;
  glassBg: string;
  sidebarBg: string;
  sidebarItemBg: string;
  sidebarItemBgHover: string;
  sidebarItemActiveBg: string;
  border: string;
  borderHover: string;
  borderStrong: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textAccent: string;
  textOnDark: string;
  textOnLight: string;
  modalOverlay: string;
  modalBg: string;
  modalBorder: string;
  modalShadow: string;
  modalHeaderBg: string;
  modalHeaderText: string;
  modalContentBg: string;
  modalContentText: string;
  modalFooterBg: string;
  modalFooterBorder: string;
  inputBg: string;
  inputBorder: string;
  inputFocusBg: string;
  inputText: string;
  inputPlaceholder: string;
  dropdownBg: string;
  dropdownBorder: string;
  dropdownHover: string;
  dropdownText: string;
  dropdownShadow: string;
  calendarBg: string;
  calendarBorder: string;
  calendarHeaderBg: string;
  calendarDayHover: string;
  calendarSelectedBg: string;
  calendarSelectedText: string;
  calendarText: string;
  calendarWeekend: string;
  scrollbarTrack: string;
  scrollbarThumb: string;
  scrollbarThumbHover: string;
  scrollbarWidth: string;
  toastSuccess: string;
  toastSuccessBorder: string;
  toastSuccessText: string;
  toastError: string;
  toastErrorBorder: string;
  toastErrorText: string;
  toastWarning: string;
  toastWarningBorder: string;
  toastWarningText: string;
  toastInfo: string;
  toastInfoBorder: string;
  toastInfoText: string;
  buttonPrimary: string;
  buttonPrimaryHover: string;
  buttonPrimaryText: string;
  buttonSecondary: string;
  buttonSecondaryHover: string;
  buttonSecondaryText: string;
  buttonGhost: string;
  buttonGhostHover: string;
  buttonGhostText: string;
  shadowCard: string;
  shadowHover: string;
  shadowDropdown: string;
  shadowToast: string;
  glowPrimary: string;
  glowSecondary: string;
  glowSuccess: string;
  glowWarning: string;
  glowAccent: string;
}

interface ThemeContextType {
  theme: Theme;
  colors: ThemeColors;
  cardCharacters: CardCharacterSet;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  showToast: (message: string, type: ToastType) => void;
  getCardStyles: (character: CardCharacter) => string;
  getButtonStyles: (variant: 'primary' | 'secondary' | 'ghost') => string;
  getModalStyles: () => string;
  getDropdownStyles: () => string;
  getCalendarStyles: () => string;
  getSelectStyles: () => string;
}

const lightCharacters: CardCharacterSet = {
  authoritative: {
    bg: 'from-[#2C3E50]/10 to-[#34495E]/5',
    text: 'text-[#2C3E50]',
    border: 'border-[#2C3E50]/20',
    accent: 'text-[#3498DB]',
    hoverBg: 'hover:from-[#2C3E50]/15 hover:to-[#34495E]/10',
    iconColor: 'text-[#3498DB]'
  },
  creative: {
    bg: 'from-[#D7CCC8]/30 to-[#BCAAA4]/20',
    text: 'text-[#5D4037]',
    border: 'border-[#A1887F]/30',
    accent: 'text-[#8D6E63]',
    hoverBg: 'hover:from-[#D7CCC8]/40 hover:to-[#BCAAA4]/30',
    iconColor: 'text-[#8D6E63]'
  },
  informative: {
    bg: 'from-[#E3F2FD]/40 to-[#BBDEFB]/30',
    text: 'text-[#1A237E]',
    border: 'border-[#90CAF9]/40',
    accent: 'text-[#2196F3]',
    hoverBg: 'hover:from-[#E3F2FD]/50 hover:to-[#BBDEFB]/40',
    iconColor: 'text-[#2196F3]'
  },
  interactive: {
    bg: 'from-[#FFF3E0]/40 to-[#FFE0B2]/30',
    text: 'text-[#E65100]',
    border: 'border-[#FFB74D]/40',
    accent: 'text-[#FF9800]',
    hoverBg: 'hover:from-[#FFF3E0]/50 hover:to-[#FFE0B2]/40',
    iconColor: 'text-[#FF9800]'
  },
  neutral: {
    bg: 'from-[#FAFAFA]/60 to-[#F5F5F5]/40',
    text: 'text-[#424242]',
    border: 'border-[#E0E0E0]/50',
    accent: 'text-[#757575]',
    hoverBg: 'hover:from-[#FAFAFA]/70 hover:to-[#F5F5F5]/50',
    iconColor: 'text-[#757575]'
  },
  urgent: {
    bg: 'from-[#FFEBEE]/40 to-[#FFCDD2]/30',
    text: 'text-[#C62828]',
    border: 'border-[#EF9A9A]/40',
    accent: 'text-[#F44336]',
    hoverBg: 'hover:from-[#FFEBEE]/50 hover:to-[#FFCDD2]/40',
    iconColor: 'text-[#F44336]'
  },
  completed: {
    bg: 'from-[#E8F5E9]/40 to-[#C8E6C9]/30',
    text: 'text-[#2E7D32]',
    border: 'border-[#A5D6A7]/40',
    accent: 'text-[#4CAF50]',
    hoverBg: 'hover:from-[#E8F5E9]/50 hover:to-[#C8E6C9]/40',
    iconColor: 'text-[#4CAF50]'
  }
};

const darkCharacters: CardCharacterSet = {
  authoritative: {
    bg: 'from-[#1A237E]/20 to-[#283593]/15',
    text: 'text-[#C5CAE9]',
    border: 'border-[#3949AB]/30',
    accent: 'text-[#7986CB]',
    hoverBg: 'hover:from-[#1A237E]/30 hover:to-[#283593]/25',
    iconColor: 'text-[#7986CB]'
  },
  creative: {
    bg: 'from-[#4E342E]/20 to-[#5D4037]/15',
    text: 'text-[#D7CCC8]',
    border: 'border-[#8D6E63]/30',
    accent: 'text-[#A1887F]',
    hoverBg: 'hover:from-[#4E342E]/30 hover:to-[#5D4037]/25',
    iconColor: 'text-[#A1887F]'
  },
  informative: {
    bg: 'from-[#0D47A1]/20 to-[#1565C0]/15',
    text: 'text-[#BBDEFB]',
    border: 'border-[#2196F3]/30',
    accent: 'text-[#64B5F6]',
    hoverBg: 'hover:from-[#0D47A1]/30 hover:to-[#1565C0]/25',
    iconColor: 'text-[#64B5F6]'
  },
  interactive: {
    bg: 'from-[#E65100]/20 to-[#EF6C00]/15',
    text: 'text-[#FFE0B2]',
    border: 'border-[#FF9800]/30',
    accent: 'text-[#FFB74D]',
    hoverBg: 'hover:from-[#E65100]/30 hover:to-[#EF6C00]/25',
    iconColor: 'text-[#FFB74D]'
  },
  neutral: {
    bg: 'from-[#212121]/40 to-[#424242]/30',
    text: 'text-[#E0E0E0]',
    border: 'border-[#616161]/40',
    accent: 'text-[#9E9E9E]',
    hoverBg: 'hover:from-[#212121]/50 hover:to-[#424242]/40',
    iconColor: 'text-[#9E9E9E]'
  },
  urgent: {
    bg: 'from-[#B71C1C]/20 to-[#C62828]/15',
    text: 'text-[#FFCDD2]',
    border: 'border-[#EF5350]/30',
    accent: 'text-[#EF9A9A]',
    hoverBg: 'hover:from-[#B71C1C]/30 hover:to-[#C62828]/25',
    iconColor: 'text-[#EF9A9A]'
  },
  completed: {
    bg: 'from-[#1B5E20]/20 to-[#2E7D32]/15',
    text: 'text-[#C8E6C9]',
    border: 'border-[#4CAF50]/30',
    accent: 'text-[#81C784]',
    hoverBg: 'hover:from-[#1B5E20]/30 hover:to-[#2E7D32]/25',
    iconColor: 'text-[#81C784]'
  }
};

const lightColors: ThemeColors = {
  paperTexture: 'bg-[url("/paper-texture-light.svg")]',
  paperBg: 'from-[#F9F7F4] to-[#F5F2EE]',
  paperOverlay: 'bg-white/40',
  cardCharacters: lightCharacters,
  background: 'from-[#F9F7F4] via-[#F5F2EE] to-[#F9F7F4]',
  backgroundGradient: 'from-white/50 to-[#F9F7F4]/50',
  cardBg: 'from-white/70 to-[#FAFAFA]/50',
  cardBgHover: 'from-[#E3F2FD]/40 to-[#F5F5F5]/40',
  glassBg: 'from-white/80 to-white/60',
  sidebarBg: 'from-[#F5F2EE]/80 via-[#FAFAFA]/80 to-[#F5F2EE]/80',
  sidebarItemBg: 'bg-white/60',
  sidebarItemBgHover: 'hover:bg-[#E3F2FD]/40',
  sidebarItemActiveBg: 'bg-gradient-to-r from-[#2196F3]/20 to-[#64B5F6]/20',
  border: 'border-[#E0E0E0]/70',
  borderHover: 'hover:border-[#2196F3]/50',
  borderStrong: 'border-[#2196F3]/40',
  borderSubtle: 'border-[#E0E0E0]/30',
  textPrimary: 'text-[#2C3E50]',
  textSecondary: 'text-[#546E7A]',
  textMuted: 'text-[#78909C]',
  textAccent: 'text-[#2196F3]',
  textOnDark: 'text-white',
  textOnLight: 'text-[#2C3E50]',
  modalOverlay: 'bg-black/40 backdrop-blur-sm',
  modalBg: 'bg-white/95 backdrop-blur-lg',
  modalBorder: 'border-[#E0E0E0]/50',
  modalShadow: 'shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)]',
  modalHeaderBg: 'bg-gradient-to-r from-[#2196F3]/10 to-[#64B5F6]/5',
  modalHeaderText: 'text-[#2C3E50]',
  modalContentBg: 'bg-white/90',
  modalContentText: 'text-[#2C3E50]',
  modalFooterBg: 'bg-[#FAFAFA]/80',
  modalFooterBorder: 'border-t-[#E0E0E0]/50',
  inputBg: 'bg-white/70',
  inputBorder: 'border-[#BDBDBD]/50',
  inputFocusBg: 'focus:bg-white/90',
  inputText: 'text-[#2C3E50]',
  inputPlaceholder: 'placeholder-[#78909C]/60',
  dropdownBg: 'bg-white/90',
  dropdownBorder: 'border-[#BDBDBD]/50',
  dropdownHover: 'hover:bg-[#E3F2FD]/40',
  dropdownText: 'text-[#2C3E50]',
  dropdownShadow: 'shadow-lg shadow-[#2C3E50]/5',
  calendarBg: 'bg-white/80',
  calendarBorder: 'border-[#E0E0E0]/60',
  calendarHeaderBg: 'bg-gradient-to-r from-[#2196F3]/20 to-[#64B5F6]/20',
  calendarDayHover: 'hover:bg-[#E3F2FD]/40',
  calendarSelectedBg: 'bg-[#2196F3]',
  calendarSelectedText: 'text-white',
  calendarText: 'text-[#2C3E50]',
  calendarWeekend: 'text-[#78909C]',
  scrollbarTrack: 'rgba(33, 150, 243, 0.05)',
  scrollbarThumb: 'linear-gradient(135deg, #2196F3, #64B5F6)',
  scrollbarThumbHover: 'linear-gradient(135deg, #64B5F6, #2196F3)',
  scrollbarWidth: '8px',
  toastSuccess: 'from-[#E8F5E9]/80 to-[#C8E6C9]/60',
  toastSuccessBorder: 'border-[#4CAF50]/40',
  toastSuccessText: 'text-[#2E7D32]',
  toastError: 'from-[#FFEBEE]/80 to-[#FFCDD2]/60',
  toastErrorBorder: 'border-[#F44336]/40',
  toastErrorText: 'text-[#C62828]',
  toastWarning: 'from-[#FFF3E0]/80 to-[#FFE0B2]/60',
  toastWarningBorder: 'border-[#FF9800]/40',
  toastWarningText: 'text-[#EF6C00]',
  toastInfo: 'from-[#E3F2FD]/80 to-[#BBDEFB]/60',
  toastInfoBorder: 'border-[#2196F3]/40',
  toastInfoText: 'text-[#1565C0]',
  buttonPrimary: 'bg-gradient-to-r from-[#2196F3] to-[#64B5F6]',
  buttonPrimaryHover: 'hover:from-[#1976D2] hover:to-[#42A5F5]',
  buttonPrimaryText: 'text-white',
  buttonSecondary: 'bg-gradient-to-r from-[#8D6E63]/20 to-[#A1887F]/10',
  buttonSecondaryHover: 'hover:from-[#8D6E63]/30 hover:to-[#A1887F]/20',
  buttonSecondaryText: 'text-[#5D4037]',
  buttonGhost: 'bg-transparent',
  buttonGhostHover: 'hover:bg-[#E3F2FD]/30',
  buttonGhostText: 'text-[#2196F3]',
  shadowCard: 'shadow-[0_4px_12px_rgba(0,0,0,0.04)]',
  shadowHover: 'shadow-[0_8px_24px_rgba(33,150,243,0.12)]',
  shadowDropdown: 'shadow-[0_10px_30px_rgba(0,0,0,0.08)]',
  shadowToast: 'shadow-[0_12px_32px_rgba(0,0,0,0.12)]',
  glowPrimary: 'rgba(33, 150, 243, 0.15)',
  glowSecondary: 'rgba(141, 110, 99, 0.15)',
  glowSuccess: 'rgba(76, 175, 80, 0.15)',
  glowWarning: 'rgba(255, 152, 0, 0.15)',
  glowAccent: 'rgba(100, 181, 246, 0.15)'
};

const darkColors: ThemeColors = {
  paperTexture: 'bg-[url("/paper-texture-dark.svg")]',
  paperBg: 'from-[#1A1A2E] to-[#16213E]',
  paperOverlay: 'bg-black/30',
  cardCharacters: darkCharacters,
  background: 'from-[#1A1A2E] via-[#16213E] to-[#1A1A2E]',
  backgroundGradient: 'from-[#0F172A]/70 to-[#1A1A2E]/70',
  cardBg: 'from-[#1E293B]/60 to-[#334155]/40',
  cardBgHover: 'from-[#1E293B]/70 to-[#334155]/50',
  glassBg: 'from-[#1E293B]/40 to-[#334155]/30',
  sidebarBg: 'from-[#1A1A2E]/90 via-[#16213E]/90 to-[#1A1A2E]/90',
  sidebarItemBg: 'bg-[#1E293B]/40',
  sidebarItemBgHover: 'hover:bg-[#1E293B]/60',
  sidebarItemActiveBg: 'bg-gradient-to-r from-[#2196F3]/20 to-[#64B5F6]/20',
  border: 'border-[#334155]/50',
  borderHover: 'hover:border-[#64B5F6]/50',
  borderStrong: 'border-[#64B5F6]/40',
  borderSubtle: 'border-[#334155]/30',
  textPrimary: 'text-[#E2E8F0]',
  textSecondary: 'text-[#CBD5E1]',
  textMuted: 'text-[#94A3B8]',
  textAccent: 'text-[#64B5F6]',
  textOnDark: 'text-white',
  textOnLight: 'text-[#1E293B]',
  modalOverlay: 'bg-black/60 backdrop-blur-sm',
  modalBg: 'bg-[#1E293B]/95 backdrop-blur-lg',
  modalBorder: 'border-[#475569]/50',
  modalShadow: 'shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)]',
  modalHeaderBg: 'bg-gradient-to-r from-[#2196F3]/20 to-[#64B5F6]/10',
  modalHeaderText: 'text-[#E2E8F0]',
  modalContentBg: 'bg-[#1E293B]/90',
  modalContentText: 'text-[#E2E8F0]',
  modalFooterBg: 'bg-[#0F172A]/80',
  modalFooterBorder: 'border-t-[#475569]/50',
  inputBg: 'bg-[#1E293B]/50',
  inputBorder: 'border-[#475569]/50',
  inputFocusBg: 'focus:bg-[#1E293B]/70',
  inputText: 'text-[#E2E8F0]',
  inputPlaceholder: 'placeholder-[#94A3B8]/50',
  dropdownBg: 'bg-[#1E293B]/90',
  dropdownBorder: 'border-[#475569]/50',
  dropdownHover: 'hover:bg-[#334155]/60',
  dropdownText: 'text-[#E2E8F0]',
  dropdownShadow: 'shadow-lg shadow-black/20',
  calendarBg: 'bg-[#1E293B]/70',
  calendarBorder: 'border-[#475569]/50',
  calendarHeaderBg: 'bg-gradient-to-r from-[#2196F3]/30 to-[#64B5F6]/30',
  calendarDayHover: 'hover:bg-[#334155]/60',
  calendarSelectedBg: 'bg-[#2196F3]',
  calendarSelectedText: 'text-white',
  calendarText: 'text-[#E2E8F0]',
  calendarWeekend: 'text-[#94A3B8]',
  scrollbarTrack: 'rgba(100, 181, 246, 0.05)',
  scrollbarThumb: 'linear-gradient(135deg, #2196F3, #64B5F6)',
  scrollbarThumbHover: 'linear-gradient(135deg, #64B5F6, #2196F3)',
  scrollbarWidth: '8px',
  toastSuccess: 'from-[#1B5E20]/40 to-[#2E7D32]/30',
  toastSuccessBorder: 'border-[#4CAF50]/40',
  toastSuccessText: 'text-[#C8E6C9]',
  toastError: 'from-[#B71C1C]/40 to-[#C62828]/30',
  toastErrorBorder: 'border-[#F44336]/40',
  toastErrorText: 'text-[#FFCDD2]',
  toastWarning: 'from-[#E65100]/40 to-[#EF6C00]/30',
  toastWarningBorder: 'border-[#FF9800]/40',
  toastWarningText: 'text-[#FFE0B2]',
  toastInfo: 'from-[#0D47A1]/40 to-[#1565C0]/30',
  toastInfoBorder: 'border-[#2196F3]/40',
  toastInfoText: 'text-[#BBDEFB]',
  buttonPrimary: 'bg-gradient-to-r from-[#2196F3] to-[#64B5F6]',
  buttonPrimaryHover: 'hover:from-[#1976D2] hover:to-[#42A5F5]',
  buttonPrimaryText: 'text-white',
  buttonSecondary: 'bg-gradient-to-r from-[#8D6E63]/30 to-[#A1887F]/20',
  buttonSecondaryHover: 'hover:from-[#8D6E63]/40 hover:to-[#A1887F]/30',
  buttonSecondaryText: 'text-[#D7CCC8]',
  buttonGhost: 'bg-transparent',
  buttonGhostHover: 'hover:bg-[#334155]/40',
  buttonGhostText: 'text-[#64B5F6]',
  shadowCard: 'shadow-[0_4px_12px_rgba(0,0,0,0.2)]',
  shadowHover: 'shadow-[0_8px_24px_rgba(33,150,243,0.15)]',
  shadowDropdown: 'shadow-[0_10px_30px_rgba(0,0,0,0.3)]',
  shadowToast: 'shadow-[0_12px_32px_rgba(0,0,0,0.35)]',
  glowPrimary: 'rgba(100, 181, 246, 0.2)',
  glowSecondary: 'rgba(167, 139, 111, 0.2)',
  glowSuccess: 'rgba(129, 199, 132, 0.2)',
  glowWarning: 'rgba(255, 183, 77, 0.2)',
  glowAccent: 'rgba(144, 202, 249, 0.2)'
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('dark');
  const [mounted, setMounted] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setMounted(true);
    const initializeApp = async () => {
      try {
        await new Promise(resolve => setTimeout(resolve, 1200));
        const savedTheme = (localStorage.getItem('argus_theme') as Theme) || 'dark';
        setThemeState(savedTheme);
        applyTheme(savedTheme);
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch {
        applyTheme('dark');
      } finally {
        setIsLoading(false);
      }
    };
    initializeApp();
  }, []);

  const applyTheme = (newTheme: Theme) => {
    const html = document.documentElement;
    if (newTheme === 'dark') {
      html.classList.add('dark');
      html.classList.remove('light');
    } else {
      html.classList.add('light');
      html.classList.remove('dark');
    }
    html.setAttribute('data-theme', newTheme);
  };

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    applyTheme(newTheme);
    localStorage.setItem('argus_theme', newTheme);
  };

  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');

  const showToast = (message: string, type: ToastType) => {
    const id = Math.random().toString(36).substring(7);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const getCardStyles = (character: CardCharacter): string => {
    const chars = theme === 'dark' ? darkCharacters : lightCharacters;
    const char = chars[character];
    return `relative overflow-hidden rounded-xl border ${char.border} backdrop-blur-sm bg-gradient-to-br ${char.bg} ${char.text} transition-all duration-300 group`;
  };

  const getButtonStyles = (variant: 'primary' | 'secondary' | 'ghost'): string => {
    const colors = theme === 'dark' ? darkColors : lightColors;
    const base = `relative overflow-hidden rounded-lg px-4 py-2.5 font-medium transition-all duration-300 group border ${variant === 'ghost' ? colors.borderSubtle : 'border-transparent'} flex items-center justify-center gap-2`;
    switch (variant) {
      case 'primary': return `${base} ${colors.buttonPrimary} ${colors.buttonPrimaryText} hover:shadow-lg`;
      case 'secondary': return `${base} ${colors.buttonSecondary} ${colors.buttonSecondaryText}`;
      case 'ghost': return `${base} ${colors.buttonGhost} ${colors.buttonGhostText}`;
      default: return base;
    }
  };

  const colors = theme === 'dark' ? darkColors : lightColors;

  const getModalStyles = (): string => `fixed inset-0 z-50 flex items-center justify-center p-4 ${colors.modalOverlay}`;
  const getDropdownStyles = (): string => `${colors.dropdownBg} ${colors.dropdownBorder} ${colors.dropdownText} backdrop-blur-md border rounded-lg shadow-lg absolute z-50 mt-1 max-h-60 overflow-auto`;
  const getCalendarStyles = (): string => `${colors.calendarBg} ${colors.calendarBorder} ${colors.calendarText} backdrop-blur-md border rounded-lg shadow-lg p-4 absolute z-50`;
  const getSelectStyles = (): string => `${colors.inputBg} ${colors.inputBorder} ${colors.inputText} backdrop-blur-sm border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#2196F3]/30 cursor-pointer appearance-none pr-10`;

  if (!mounted || isLoading) return <LoadingScreen />;

  return (
    <ThemeContext.Provider value={{ theme, colors, cardCharacters: theme === 'dark' ? darkCharacters : lightCharacters, toggleTheme, setTheme, showToast, getCardStyles, getButtonStyles, getModalStyles, getDropdownStyles, getCalendarStyles, getSelectStyles }}>
      <div className={`fixed inset-0 bg-repeat opacity-[0.02] pointer-events-none z-[-1]`} />
      <div className={`min-h-screen bg-gradient-to-br ${colors.background} transition-colors duration-500`}>
        {children}
      </div>

      <style jsx global>{`
        :root {
          --glow-primary: ${colors.glowPrimary};
          --glow-secondary: ${colors.glowSecondary};
          --glow-success: ${colors.glowSuccess};
          --glow-warning: ${colors.glowWarning};
          --scrollbar-width: ${colors.scrollbarWidth};
        }
        ::-webkit-scrollbar { width: var(--scrollbar-width); height: var(--scrollbar-width); }
        ::-webkit-scrollbar-track { background: ${colors.scrollbarTrack}; border-radius: 10px; }
        ::-webkit-scrollbar-thumb { background: ${colors.scrollbarThumb}; border-radius: 10px; }
        ::-webkit-scrollbar-thumb:hover { background: ${colors.scrollbarThumbHover}; }
        select { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='${theme === 'dark' ? '%2364B5F6' : '%232196F3'}' d='M6 9L1 4h10z'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 0.75rem center; background-size: 12px; }
        select option { background: ${theme === 'dark' ? '#1E293B' : '#FFFFFF'}; color: ${theme === 'dark' ? '#E2E8F0' : '#2C3E50'}; }
        @keyframes dropdownSlide { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes modalSlideIn { from { opacity: 0; transform: translateY(-20px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
        .modal-backdrop { backdrop-filter: blur(8px); animation: fadeIn 0.2s ease-out; }
        .modal-content { animation: modalSlideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1); }
        @keyframes toastSlideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        .animate-toast-slide { animation: toastSlideIn 0.3s ease-out; }
        @keyframes progress { 0% { width: 0%; } 50% { width: 70%; } 100% { width: 100%; } }
        .animate-progress { animation: progress 2s ease-in-out infinite; }
        input:focus, textarea:focus, select:focus { outline: 2px solid ${theme === 'dark' ? 'rgba(100, 181, 246, 0.3)' : 'rgba(33, 150, 243, 0.3)'}; outline-offset: 2px; }
      `}</style>

      <div className="fixed top-4 right-4 z-[9999] space-y-2 pointer-events-none">
        {toasts.map(toast => {
          const cfg = {
            success: { bg: colors.toastSuccess, border: colors.toastSuccessBorder, text: colors.toastSuccessText, icon: '✓' },
            error: { bg: colors.toastError, border: colors.toastErrorBorder, text: colors.toastErrorText, icon: '✕' },
            warning: { bg: colors.toastWarning, border: colors.toastWarningBorder, text: colors.toastWarningText, icon: '⚠' },
            info: { bg: colors.toastInfo, border: colors.toastInfoBorder, text: colors.toastInfoText, icon: 'ℹ' },
          }[toast.type];
          return (
            <div key={toast.id} className={`pointer-events-auto relative overflow-hidden rounded-xl border backdrop-blur-md px-4 py-3 min-w-[300px] max-w-md animate-toast-slide shadow-lg bg-gradient-to-r ${cfg.bg} ${cfg.border}`}>
              <div className="flex items-center gap-3">
                <span className={`font-bold ${cfg.text}`}>{cfg.icon}</span>
                <p className={`${cfg.text} font-medium text-sm flex-1`}>{toast.message}</p>
                <button onClick={() => setToasts(p => p.filter(t => t.id !== toast.id))} className={`${cfg.text} hover:opacity-70 font-bold text-lg`}>×</button>
              </div>
            </div>
          );
        })}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

function LoadingScreen() {
  const isDark = true;
  const colors = darkColors;
  return (
    <div className={`fixed inset-0 z-[9999] flex items-center justify-center bg-gradient-to-br ${colors.background}`}>
      <div className="relative z-10 text-center space-y-8">
        <div className="relative mx-auto w-20 h-20">
          <div className="absolute inset-0 rounded-full animate-spin" style={{ border: '3px solid transparent', borderTopColor: '#2196F3', borderRightColor: '#64B5F6', animationDuration: '1s' }} />
          <div className="absolute inset-2 rounded-full animate-spin" style={{ border: '3px solid transparent', borderBottomColor: '#64B5F6', borderLeftColor: '#90CAF9', animationDuration: '1.5s', animationDirection: 'reverse' }} />
          <div className="absolute inset-0 m-auto w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: '#64B5F6', boxShadow: '0 0 20px rgba(100, 181, 246, 0.5)', margin: 'auto', top: 0, bottom: 0, left: 0, right: 0, position: 'absolute' }} />
        </div>
        <div className="space-y-3">
          <h2 className="text-2xl font-bold text-[#E2E8F0] tracking-widest uppercase text-sm">ARGUS</h2>
          <p className="text-[#94A3B8] text-sm">Initializing system...</p>
        </div>
        <div className="w-64 mx-auto h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(100, 181, 246, 0.1)' }}>
          <div className="h-full rounded-full animate-progress" style={{ background: 'linear-gradient(90deg, #2196F3, #64B5F6, #90CAF9)' }} />
        </div>
      </div>
    </div>
  );
}