import { SharedArray } from "k6/data";

const fixture = new SharedArray("benchmark fixture", () => [
  JSON.parse(open("../.runtime/fixture.json")),
]);

export const getUserToken = (vu = __VU) => {
  const user = fixture[0].users[(vu - 1) % fixture[0].users.length];
  if (!user?.accessToken) throw new Error(`No prepared access token for virtual user ${vu}.`);
  return user.accessToken;
};

export const getAdminToken = () => {
  const token = fixture[0].admin?.accessToken;
  if (!token) throw new Error("No prepared administrator access token.");
  return token;
};

export const getFixture = () => fixture[0];
