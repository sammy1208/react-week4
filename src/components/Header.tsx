import { NavLink } from "react-router";
import { clearStoredPassword } from "../security/passwordSession";

export default function Header() {
  return (
    <header className="header">
      <NavLink to={"/"} className="navLink">
        <img width="34" height="34" src={import.meta.env.BASE_URL + "img/favicon.png"} alt="" />
        <p>Nyarchive <span>貓貓書庫</span></p>
      </NavLink>
      <nav aria-label="書庫工具" className="library-links">
        <NavLink to="/search">搜尋</NavLink>
        <NavLink to="/shelf">我的書架</NavLink>
        <button type="button" onClick={clearStoredPassword} aria-label="鎖定書庫">
          <svg width="20" height="22" viewBox="0 0 20 22" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="2" y="9" width="16" height="12" rx="2"/><path d="M5 9V6a5 5 0 0 1 10 0v3"/>
          </svg>
        </button>
      </nav>
    </header>
  );
}
