import type {Data} from "./model";
import {employeeIdentity} from "./employee-identity";

const first = "Amelia Daniel Priya Oliver Sofia Ethan Naomi Lucas Aisha Henry Clara Mateo Maya Arjun Chloe Leo Elena Owen Zara Theo Layla Adam Nora Liam Eva".split(" ");
const last = "Bennett Chen Kapoor Brooks Rivera Foster Ahmed Park Carter Patel Morgan Hayes Torres Singh Reed Scott Shah Bailey Lewis Ellis Cooper Quinn Price Ward Wood".split(" ");

export function migrateEngroIdentity(data: Data) {
  let changed = false;
  const org = data.settings.find(row => row.id === "organization");
  if (org?.name === "Nexora Global Solutions") {
    org.name = "Engro Holdings";
    changed = true;
  }
  for (const employee of data.employees) {
    const match = /^NX-(\d{3})$/.exec(String(employee.id));
    if (!match) continue;
    const index = Number(match[1]) - 1;
    if (index < 0 || index >= 100) continue;
    const oldName = first[index % 25] + " " + last[(index * 7 + Math.floor(index / 25)) % 25];
    if (employee.name !== oldName) continue;
    const identity = employeeIdentity(index + 1);
    employee.name = identity.name;
    employee.avatar = identity.avatar;
    if (employee.email === oldName.toLowerCase().replace(" ", ".") + "@nexora.example") employee.email = identity.email;
    if (employee.phone === "+1 202 555 " + String(100 + index).padStart(4, "0")) employee.phone = "";
    const oldLocations = ["New York","London","Singapore","Toronto","Remote"];
    if (employee.location === oldLocations[(index+1)%5]) employee.location = ["Karachi","Lahore","Islamabad","Daharki","Multan"][(index+1)%5];
    for (const user of data.users.filter(row => row.employeeId === employee.id)) {
      if (user.name === oldName) user.name = employee.name;
      if (user.email === String(user.id).replace(/^U-/, "") + "@nexora.example" && !data.users.some(row => row.id !== user.id && row.email === employee.email)) user.email = employee.email;
    }
    changed = true;
  }
  return changed;
}
