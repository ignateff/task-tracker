import { Container, Text } from "@mantine/core";
import styles from "./WelcomeFooter.module.css";

export function WelcomeFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <Container size="sm" className={styles.content}>
        <Text size="sm" c="gray.7">
          © {year} Task Tracker
        </Text>
      </Container>
    </footer>
  );
}
