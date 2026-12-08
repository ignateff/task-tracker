import { Container } from "@mantine/core";
import { Link } from "react-router-dom";
import styles from "./WelcomeHeader.module.css";

export function WelcomeHeader() {
  return (
    <header className={styles.header}>
      <Container size="sm" className={styles.content}>
        <Link className={styles.brand} to="/">
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="2" width="20" height="20" rx="5" fill="currentColor" />
            <path d="m7 12 3 3 7-7" stroke="white" strokeWidth="2" />
          </svg>
          Task Tracker
        </Link>
        <nav aria-label="Основная навигация" className={styles.nav}>
          <Link to="/" aria-current="page">
            Главная
          </Link>
          <Link to="/dashboard">Dashboard</Link>
        </nav>
      </Container>
    </header>
  );
}
