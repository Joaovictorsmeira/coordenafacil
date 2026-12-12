import { fakerPT_BR as faker } from "@faker-js/faker";
export const fictitiousStudent = () => ({
  fullName: faker.person.fullName(),
  guardianName: faker.person.fullName(),
  registrationNumber: null,
  birthDate: null,
  guardianPhone: null,
  classId: null,
  startDate: "2026-01-01",
});
