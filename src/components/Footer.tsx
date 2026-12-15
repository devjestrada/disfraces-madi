import React from 'react';
import { Mail, Phone, MapPin, Clock, Heart, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePublicData } from '../context/PublicDataContext';
import { trackWhatsAppClick } from '../services/trackingService';
import logoDisfracesMadi from '../assets/images/logo_disfraces_madi.png';

export default function Footer() {
  const { contactInfo } = usePublicData();

  return (
    <footer className="bg-[#1e1b18] text-[#fff8f5] pt-16 pb-8 border-t-4 border-[#a8001a]" id="main-footer">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12" id="footer-grid">
          {/* Brand Column */}
          <div className="space-y-4" id="footer-brand-col">
            <div className="flex items-center space-x-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#a8001a] text-white shadow-md">
                <img
                  src={logoDisfracesMadi}
                  alt="Logo de Disfraces Madi"
                  className="h-9 w-9 object-contain"
                />
              </div>
              <span className="font-serif text-2xl font-bold tracking-tight text-white">
                Disfraces <span className="text-[#fdc003]">Madi</span>
              </span>
            </div>
            <p className="text-sm text-[#fff8f5]/70 leading-relaxed font-sans">
              Preservando la tradición y el brillo del Carnaval de Barranquilla con alta costura, polleras majestuosas y los personajes que hacen latir nuestro patrimonio cultural.
            </p>
            <div className="pt-2">
              <span className="inline-block bg-[#a8001a] text-[#fff8f5] text-[11px] font-mono tracking-widest uppercase px-3 py-1.5 rounded-full font-bold">
                ★ Herencia Carnavalera ★
              </span>
            </div>
          </div>

          {/* Quick Links Column */}
          <div className="space-y-4" id="footer-links-col">
            <h3 className="font-serif text-lg font-semibold tracking-wide text-[#fdc003] border-b border-[#fff8f5]/10 pb-2">
              Nuestra Tienda
            </h3>
            <ul className="space-y-3 text-sm text-[#fff8f5]/80 font-medium">
              <li>
                <Link to="/" className="hover:text-[#fdc003] transition-colors cursor-pointer text-left">
                  Inicio
                </Link>
              </li>
              <li>
                <Link to="/catalogo" className="hover:text-[#fdc003] transition-colors cursor-pointer text-left">
                  Explorar Catálogo
                </Link>
              </li>
              <li>
                <Link to="/servicios" className="hover:text-[#fdc003] transition-colors cursor-pointer text-left">
                  Nuestros Servicios
                </Link>
              </li>
              <li>
                <Link to="/nuestra-historia" className="hover:text-[#fdc003] transition-colors cursor-pointer text-left">
                  Nuestra Historia
                </Link>
              </li>
              <li>
                <Link to="/contacto" className="hover:text-[#fdc003] transition-colors cursor-pointer text-left">
                  Ponte en Contacto
                </Link>
              </li>
            </ul>
          </div>

          {/* Opening Hours Column */}
          <div className="space-y-4" id="footer-hours-col">
            <h3 className="font-serif text-lg font-semibold tracking-wide text-[#fdc003] border-b border-[#fff8f5]/10 pb-2">
              Horario de Atención
            </h3>
            <div className="space-y-3.5 text-sm text-[#fff8f5]/80">
              {contactInfo.workingHours.map((schedule, idx) => (
                <div key={idx} className="flex items-start space-x-2">
                  <Clock className="h-4 w-4 text-[#fdc003] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-white">{schedule.days}</p>
                    <p className="text-xs text-[#fff8f5]/60">{schedule.hours}</p>
                  </div>
                </div>
              ))}
              <div className="bg-[#a8001a]/20 border border-[#a8001a]/30 p-2.5 rounded-lg text-xs text-[#fff8f5]/90">
                <span className="font-bold text-[#fdc003]">¡Nota de Carnaval!</span> Durante los meses de Enero, Febrero y Marzo atendemos domingos y feriados.
              </div>
            </div>
          </div>

          {/* Contact Details Column */}
          <div className="space-y-4" id="footer-contact-col">
            <h3 className="font-serif text-lg font-semibold tracking-wide text-[#fdc003] border-b border-[#fff8f5]/10 pb-2">
              Contacto Directo
            </h3>
            <ul className="space-y-3.5 text-sm text-[#fff8f5]/80">
              <li className="flex items-center space-x-2.5">
                <Phone className="h-4 w-4 text-[#fdc003]" />
                <a href={`https://wa.me/${contactInfo.whatsapp}`} target="_blank" rel="noopener noreferrer" onClick={() => trackWhatsAppClick({ source: 'footer' })} className="hover:text-[#fdc003] transition-colors font-semibold">
                  WhatsApp: {contactInfo.phone}
                </a>
              </li>
              <li className="flex items-center space-x-2.5">
                <Mail className="h-4 w-4 text-[#fdc003]" />
                <a href={`mailto:${contactInfo.email}`} className="hover:text-[#fdc003] transition-colors break-all">
                  Email: {contactInfo.email}
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4" id="footer-bottom-bar">
          <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-4">
            <p className="text-xs text-[#fff8f5]/50 text-center sm:text-left">
              &copy; {new Date().getFullYear()} Disfraces Madi. Todos los derechos reservados. Barranquilla, Colombia.
            </p>
            <Link
              to="/admin"
              id="footer-link-admin"
              className="inline-flex min-h-11 sm:min-h-0 items-center gap-1.5 rounded text-xs text-[#fff8f5]/50 transition-colors hover:text-[#fdc003] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fdc003]"
            >
              <User className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Acceso administrativo</span>
            </Link>
          </div>
          <div className="flex items-center text-xs text-[#fff8f5]/50 space-x-1">
            <span>Hecho con amor y pasión por la tradición</span>
            <Heart className="h-3.5 w-3.5 text-[#a8001a] fill-[#a8001a]" />
            <span>del Carnaval de Barranquilla</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
