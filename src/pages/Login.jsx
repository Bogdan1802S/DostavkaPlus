import { useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { home } from "../api";
import {
  formatRussianPhone,
  handlePhoneKeyDown,
  RUSSIAN_PHONE_PATTERN,
} from "../utils/phone";

export function Phone({ value, onChange }) {
  return (
    <label>
      Телефон
      <input
        type="tel"
        required
        autoComplete="tel"
        placeholder="+7 900 123-45-67"
        value={value}
        onKeyDown={(e) => handlePhoneKeyDown(e, onChange)}
        onChange={(e) => onChange(formatRussianPhone(e.target.value))}
      />
      {value && !RUSSIAN_PHONE_PATTERN.test(value) && (
        <small>Введите 11 цифр с кодом +7</small>
      )}
    </label>
  );
}

export default function Login({ register = false }) {
  const { busy, run, setToast } = useOutletContext();
  const navigate = useNavigate();
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [phone, setPhone] = useState(""),
    [password, setPassword] = useState(""),
    [show, setShow] = useState(false),
    [consent, setConsent] = useState(false),
    [error, setError] = useState("");
  const validName =
    /^[\p{L} '-]+$/u.test(name) && name.replace(/[^\p{L}]/gu, "").length >= 2;
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const valid =
    validEmail &&
    password.length >= 8 &&
    (!register ||
      (validName &&
        consent &&
        /\d/.test(password) &&
        RUSSIAN_PHONE_PATTERN.test(phone)));
  function submit(e) {
    e.preventDefault();
    if (!valid) return;
    const creds = { email: email.trim(), password };
    if (register)
      run(
        "/register",
        { ...creds, name, phone, consent },
        () => {
          navigate("/login");
          setToast("Аккаунт создан. Войдите в систему");
        },
        setError,
      );
    else
      run(
        "/login",
        creds,
        (role) => navigate(home(role), { replace: true }),
        setError,
      );
  }
  return (
    <form className="card auth stack" onSubmit={submit}>
      <div className="tabs">
        <Link aria-current={!register} to="/login">
          Вход
        </Link>
        <Link aria-current={register} to="/register">
          Регистрация
        </Link>
      </div>
      {register && (
        <>
          <label>
            Имя
            <input
              required
              autoComplete="name"
              placeholder="Анна"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
            />
            {name && !validName && <small>Введите имя от двух букв</small>}
          </label>
          <Phone value={phone} onChange={setPhone} />
        </>
      )}
      <label>
        Email
        <input
          type="email"
          autoComplete="email"
          placeholder="name@mail.ru"
          maxLength={254}
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
        />
        {email && !validEmail && (
          <small>Укажите email в формате name@domain.ru</small>
        )}
      </label>
      {error && <span role="alert">{error}</span>}
      <div>
        <label htmlFor="password">Пароль</label>
        <div className="password">
          <input
            id="password"
            type={show ? "text" : "password"}
            required
            maxLength={512}
            autoComplete={register ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (!register) setError("");
            }}
          />
          <button
            type="button"
            className="plain"
            aria-label={show ? "Скрыть пароль" : "Показать пароль"}
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        </div>
        <small>
          {register ? "От 8 символов, минимум одна цифра" : "От 8 символов"}
        </small>
      </div>
      {register && (
        <label className="inline">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          Согласен с обработкой персональных данных
        </label>
      )}
      <button disabled={!valid || busy}>
        {register ? "Создать аккаунт" : "Войти"}
      </button>
      {register ? (
        <Link to="/login">Уже есть аккаунт? Войти</Link>
      ) : (
        <div>
          Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
          <p>
            или <Link to="/">продолжайте как гость</Link>
          </p>
        </div>
      )}
    </form>
  );
}
