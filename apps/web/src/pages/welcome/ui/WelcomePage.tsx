import { Button, Container, Stack, Title } from "@mantine/core";
import { Link } from "react-router-dom";

export function WelcomePage() {
  return (
    <Container component="main" size="sm" py="xl">
      <Stack align="flex-start" gap="xl">
        <Title order={1}>Добро пожаловать в Task tracker</Title>
        <Button component={Link} to="/dashboard" size="md" color="blue.8">
          Dashboard
        </Button>
      </Stack>
    </Container>
  );
}
