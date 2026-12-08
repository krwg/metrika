/** Metrika operational error catalog — bilingual labels for audit/debug UI. */
export type ErrorCatalogEntry = {
  code: string;
  entity: string;
  action: string;
  ruTitle: string;
  enTitle: string;
  ruHint: string;
  enHint: string;
};

export const ERROR_CATALOG: ErrorCatalogEntry[] = [
  {
    "code": "ITEM_NOT_FOUND_001",
    "entity": "item",
    "action": "item.not_found",
    "ruTitle": "Товар: не найден",
    "enTitle": "Item: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "ITEM_INVALID_002",
    "entity": "item",
    "action": "item.invalid",
    "ruTitle": "Товар: некорректные данные",
    "enTitle": "Item: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "ITEM_DENIED_003",
    "entity": "item",
    "action": "item.denied",
    "ruTitle": "Товар: недостаточно прав",
    "enTitle": "Item: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "ITEM_CONFLICT_004",
    "entity": "item",
    "action": "item.conflict",
    "ruTitle": "Товар: конфликт данных",
    "enTitle": "Item: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "ITEM_LOCKED_005",
    "entity": "item",
    "action": "item.locked",
    "ruTitle": "Товар: объект заблокирован",
    "enTitle": "Item: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "ITEM_TIMEOUT_006",
    "entity": "item",
    "action": "item.timeout",
    "ruTitle": "Товар: таймаут",
    "enTitle": "Item: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "ITEM_IO_007",
    "entity": "item",
    "action": "item.io",
    "ruTitle": "Товар: ошибка ввода-вывода",
    "enTitle": "Item: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "ITEM_PARSE_008",
    "entity": "item",
    "action": "item.parse",
    "ruTitle": "Товар: ошибка разбора",
    "enTitle": "Item: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "ITEM_RANGE_009",
    "entity": "item",
    "action": "item.range",
    "ruTitle": "Товар: вне допустимого диапазона",
    "enTitle": "Item: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "ITEM_EMPTY_010",
    "entity": "item",
    "action": "item.empty",
    "ruTitle": "Товар: пустое значение",
    "enTitle": "Item: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "STOCK_NOT_FOUND_011",
    "entity": "stock",
    "action": "stock.not_found",
    "ruTitle": "Склад: не найден",
    "enTitle": "Stock: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "STOCK_INVALID_012",
    "entity": "stock",
    "action": "stock.invalid",
    "ruTitle": "Склад: некорректные данные",
    "enTitle": "Stock: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "STOCK_DENIED_013",
    "entity": "stock",
    "action": "stock.denied",
    "ruTitle": "Склад: недостаточно прав",
    "enTitle": "Stock: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "STOCK_CONFLICT_014",
    "entity": "stock",
    "action": "stock.conflict",
    "ruTitle": "Склад: конфликт данных",
    "enTitle": "Stock: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "STOCK_LOCKED_015",
    "entity": "stock",
    "action": "stock.locked",
    "ruTitle": "Склад: объект заблокирован",
    "enTitle": "Stock: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "STOCK_TIMEOUT_016",
    "entity": "stock",
    "action": "stock.timeout",
    "ruTitle": "Склад: таймаут",
    "enTitle": "Stock: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "STOCK_IO_017",
    "entity": "stock",
    "action": "stock.io",
    "ruTitle": "Склад: ошибка ввода-вывода",
    "enTitle": "Stock: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "STOCK_PARSE_018",
    "entity": "stock",
    "action": "stock.parse",
    "ruTitle": "Склад: ошибка разбора",
    "enTitle": "Stock: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "STOCK_RANGE_019",
    "entity": "stock",
    "action": "stock.range",
    "ruTitle": "Склад: вне допустимого диапазона",
    "enTitle": "Stock: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "STOCK_EMPTY_020",
    "entity": "stock",
    "action": "stock.empty",
    "ruTitle": "Склад: пустое значение",
    "enTitle": "Stock: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "SCANNER_NOT_FOUND_021",
    "entity": "scanner",
    "action": "scanner.not_found",
    "ruTitle": "Сканер: не найден",
    "enTitle": "Scanner: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "SCANNER_INVALID_022",
    "entity": "scanner",
    "action": "scanner.invalid",
    "ruTitle": "Сканер: некорректные данные",
    "enTitle": "Scanner: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "SCANNER_DENIED_023",
    "entity": "scanner",
    "action": "scanner.denied",
    "ruTitle": "Сканер: недостаточно прав",
    "enTitle": "Scanner: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "SCANNER_CONFLICT_024",
    "entity": "scanner",
    "action": "scanner.conflict",
    "ruTitle": "Сканер: конфликт данных",
    "enTitle": "Scanner: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "SCANNER_LOCKED_025",
    "entity": "scanner",
    "action": "scanner.locked",
    "ruTitle": "Сканер: объект заблокирован",
    "enTitle": "Scanner: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "SCANNER_TIMEOUT_026",
    "entity": "scanner",
    "action": "scanner.timeout",
    "ruTitle": "Сканер: таймаут",
    "enTitle": "Scanner: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "SCANNER_IO_027",
    "entity": "scanner",
    "action": "scanner.io",
    "ruTitle": "Сканер: ошибка ввода-вывода",
    "enTitle": "Scanner: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "SCANNER_PARSE_028",
    "entity": "scanner",
    "action": "scanner.parse",
    "ruTitle": "Сканер: ошибка разбора",
    "enTitle": "Scanner: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "SCANNER_RANGE_029",
    "entity": "scanner",
    "action": "scanner.range",
    "ruTitle": "Сканер: вне допустимого диапазона",
    "enTitle": "Scanner: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "SCANNER_EMPTY_030",
    "entity": "scanner",
    "action": "scanner.empty",
    "ruTitle": "Сканер: пустое значение",
    "enTitle": "Scanner: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "LOCATION_NOT_FOUND_031",
    "entity": "location",
    "action": "location.not_found",
    "ruTitle": "Адрес: не найден",
    "enTitle": "Location: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "LOCATION_INVALID_032",
    "entity": "location",
    "action": "location.invalid",
    "ruTitle": "Адрес: некорректные данные",
    "enTitle": "Location: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "LOCATION_DENIED_033",
    "entity": "location",
    "action": "location.denied",
    "ruTitle": "Адрес: недостаточно прав",
    "enTitle": "Location: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "LOCATION_CONFLICT_034",
    "entity": "location",
    "action": "location.conflict",
    "ruTitle": "Адрес: конфликт данных",
    "enTitle": "Location: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "LOCATION_LOCKED_035",
    "entity": "location",
    "action": "location.locked",
    "ruTitle": "Адрес: объект заблокирован",
    "enTitle": "Location: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "LOCATION_TIMEOUT_036",
    "entity": "location",
    "action": "location.timeout",
    "ruTitle": "Адрес: таймаут",
    "enTitle": "Location: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "LOCATION_IO_037",
    "entity": "location",
    "action": "location.io",
    "ruTitle": "Адрес: ошибка ввода-вывода",
    "enTitle": "Location: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "LOCATION_PARSE_038",
    "entity": "location",
    "action": "location.parse",
    "ruTitle": "Адрес: ошибка разбора",
    "enTitle": "Location: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "LOCATION_RANGE_039",
    "entity": "location",
    "action": "location.range",
    "ruTitle": "Адрес: вне допустимого диапазона",
    "enTitle": "Location: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "LOCATION_EMPTY_040",
    "entity": "location",
    "action": "location.empty",
    "ruTitle": "Адрес: пустое значение",
    "enTitle": "Location: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "SESSION_NOT_FOUND_041",
    "entity": "session",
    "action": "session.not_found",
    "ruTitle": "Сессия: не найден",
    "enTitle": "Session: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "SESSION_INVALID_042",
    "entity": "session",
    "action": "session.invalid",
    "ruTitle": "Сессия: некорректные данные",
    "enTitle": "Session: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "SESSION_DENIED_043",
    "entity": "session",
    "action": "session.denied",
    "ruTitle": "Сессия: недостаточно прав",
    "enTitle": "Session: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "SESSION_CONFLICT_044",
    "entity": "session",
    "action": "session.conflict",
    "ruTitle": "Сессия: конфликт данных",
    "enTitle": "Session: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "SESSION_LOCKED_045",
    "entity": "session",
    "action": "session.locked",
    "ruTitle": "Сессия: объект заблокирован",
    "enTitle": "Session: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "SESSION_TIMEOUT_046",
    "entity": "session",
    "action": "session.timeout",
    "ruTitle": "Сессия: таймаут",
    "enTitle": "Session: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "SESSION_IO_047",
    "entity": "session",
    "action": "session.io",
    "ruTitle": "Сессия: ошибка ввода-вывода",
    "enTitle": "Session: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "SESSION_PARSE_048",
    "entity": "session",
    "action": "session.parse",
    "ruTitle": "Сессия: ошибка разбора",
    "enTitle": "Session: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "SESSION_RANGE_049",
    "entity": "session",
    "action": "session.range",
    "ruTitle": "Сессия: вне допустимого диапазона",
    "enTitle": "Session: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "SESSION_EMPTY_050",
    "entity": "session",
    "action": "session.empty",
    "ruTitle": "Сессия: пустое значение",
    "enTitle": "Session: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "ACL_NOT_FOUND_051",
    "entity": "acl",
    "action": "acl.not_found",
    "ruTitle": "Права: не найден",
    "enTitle": "ACL: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "ACL_INVALID_052",
    "entity": "acl",
    "action": "acl.invalid",
    "ruTitle": "Права: некорректные данные",
    "enTitle": "ACL: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "ACL_DENIED_053",
    "entity": "acl",
    "action": "acl.denied",
    "ruTitle": "Права: недостаточно прав",
    "enTitle": "ACL: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "ACL_CONFLICT_054",
    "entity": "acl",
    "action": "acl.conflict",
    "ruTitle": "Права: конфликт данных",
    "enTitle": "ACL: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "ACL_LOCKED_055",
    "entity": "acl",
    "action": "acl.locked",
    "ruTitle": "Права: объект заблокирован",
    "enTitle": "ACL: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "ACL_TIMEOUT_056",
    "entity": "acl",
    "action": "acl.timeout",
    "ruTitle": "Права: таймаут",
    "enTitle": "ACL: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "ACL_IO_057",
    "entity": "acl",
    "action": "acl.io",
    "ruTitle": "Права: ошибка ввода-вывода",
    "enTitle": "ACL: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "ACL_PARSE_058",
    "entity": "acl",
    "action": "acl.parse",
    "ruTitle": "Права: ошибка разбора",
    "enTitle": "ACL: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "ACL_RANGE_059",
    "entity": "acl",
    "action": "acl.range",
    "ruTitle": "Права: вне допустимого диапазона",
    "enTitle": "ACL: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "ACL_EMPTY_060",
    "entity": "acl",
    "action": "acl.empty",
    "ruTitle": "Права: пустое значение",
    "enTitle": "ACL: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "DB_NOT_FOUND_061",
    "entity": "db",
    "action": "db.not_found",
    "ruTitle": "База: не найден",
    "enTitle": "Database: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "DB_INVALID_062",
    "entity": "db",
    "action": "db.invalid",
    "ruTitle": "База: некорректные данные",
    "enTitle": "Database: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "DB_DENIED_063",
    "entity": "db",
    "action": "db.denied",
    "ruTitle": "База: недостаточно прав",
    "enTitle": "Database: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "DB_CONFLICT_064",
    "entity": "db",
    "action": "db.conflict",
    "ruTitle": "База: конфликт данных",
    "enTitle": "Database: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "DB_LOCKED_065",
    "entity": "db",
    "action": "db.locked",
    "ruTitle": "База: объект заблокирован",
    "enTitle": "Database: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "DB_TIMEOUT_066",
    "entity": "db",
    "action": "db.timeout",
    "ruTitle": "База: таймаут",
    "enTitle": "Database: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "DB_IO_067",
    "entity": "db",
    "action": "db.io",
    "ruTitle": "База: ошибка ввода-вывода",
    "enTitle": "Database: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "DB_PARSE_068",
    "entity": "db",
    "action": "db.parse",
    "ruTitle": "База: ошибка разбора",
    "enTitle": "Database: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "DB_RANGE_069",
    "entity": "db",
    "action": "db.range",
    "ruTitle": "База: вне допустимого диапазона",
    "enTitle": "Database: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "DB_EMPTY_070",
    "entity": "db",
    "action": "db.empty",
    "ruTitle": "База: пустое значение",
    "enTitle": "Database: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "PURCHASE_NOT_FOUND_071",
    "entity": "purchase",
    "action": "purchase.not_found",
    "ruTitle": "Закупка: не найден",
    "enTitle": "Purchase: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "PURCHASE_INVALID_072",
    "entity": "purchase",
    "action": "purchase.invalid",
    "ruTitle": "Закупка: некорректные данные",
    "enTitle": "Purchase: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "PURCHASE_DENIED_073",
    "entity": "purchase",
    "action": "purchase.denied",
    "ruTitle": "Закупка: недостаточно прав",
    "enTitle": "Purchase: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "PURCHASE_CONFLICT_074",
    "entity": "purchase",
    "action": "purchase.conflict",
    "ruTitle": "Закупка: конфликт данных",
    "enTitle": "Purchase: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "PURCHASE_LOCKED_075",
    "entity": "purchase",
    "action": "purchase.locked",
    "ruTitle": "Закупка: объект заблокирован",
    "enTitle": "Purchase: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "PURCHASE_TIMEOUT_076",
    "entity": "purchase",
    "action": "purchase.timeout",
    "ruTitle": "Закупка: таймаут",
    "enTitle": "Purchase: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "PURCHASE_IO_077",
    "entity": "purchase",
    "action": "purchase.io",
    "ruTitle": "Закупка: ошибка ввода-вывода",
    "enTitle": "Purchase: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "PURCHASE_PARSE_078",
    "entity": "purchase",
    "action": "purchase.parse",
    "ruTitle": "Закупка: ошибка разбора",
    "enTitle": "Purchase: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "PURCHASE_RANGE_079",
    "entity": "purchase",
    "action": "purchase.range",
    "ruTitle": "Закупка: вне допустимого диапазона",
    "enTitle": "Purchase: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "PURCHASE_EMPTY_080",
    "entity": "purchase",
    "action": "purchase.empty",
    "ruTitle": "Закупка: пустое значение",
    "enTitle": "Purchase: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "DOCUMENT_NOT_FOUND_081",
    "entity": "document",
    "action": "document.not_found",
    "ruTitle": "Документ: не найден",
    "enTitle": "Document: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "DOCUMENT_INVALID_082",
    "entity": "document",
    "action": "document.invalid",
    "ruTitle": "Документ: некорректные данные",
    "enTitle": "Document: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "DOCUMENT_DENIED_083",
    "entity": "document",
    "action": "document.denied",
    "ruTitle": "Документ: недостаточно прав",
    "enTitle": "Document: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "DOCUMENT_CONFLICT_084",
    "entity": "document",
    "action": "document.conflict",
    "ruTitle": "Документ: конфликт данных",
    "enTitle": "Document: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "DOCUMENT_LOCKED_085",
    "entity": "document",
    "action": "document.locked",
    "ruTitle": "Документ: объект заблокирован",
    "enTitle": "Document: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "DOCUMENT_TIMEOUT_086",
    "entity": "document",
    "action": "document.timeout",
    "ruTitle": "Документ: таймаут",
    "enTitle": "Document: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "DOCUMENT_IO_087",
    "entity": "document",
    "action": "document.io",
    "ruTitle": "Документ: ошибка ввода-вывода",
    "enTitle": "Document: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "DOCUMENT_PARSE_088",
    "entity": "document",
    "action": "document.parse",
    "ruTitle": "Документ: ошибка разбора",
    "enTitle": "Document: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "DOCUMENT_RANGE_089",
    "entity": "document",
    "action": "document.range",
    "ruTitle": "Документ: вне допустимого диапазона",
    "enTitle": "Document: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "DOCUMENT_EMPTY_090",
    "entity": "document",
    "action": "document.empty",
    "ruTitle": "Документ: пустое значение",
    "enTitle": "Document: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "PRINT_NOT_FOUND_091",
    "entity": "print",
    "action": "print.not_found",
    "ruTitle": "Печать: не найден",
    "enTitle": "Print: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "PRINT_INVALID_092",
    "entity": "print",
    "action": "print.invalid",
    "ruTitle": "Печать: некорректные данные",
    "enTitle": "Print: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "PRINT_DENIED_093",
    "entity": "print",
    "action": "print.denied",
    "ruTitle": "Печать: недостаточно прав",
    "enTitle": "Print: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "PRINT_CONFLICT_094",
    "entity": "print",
    "action": "print.conflict",
    "ruTitle": "Печать: конфликт данных",
    "enTitle": "Print: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "PRINT_LOCKED_095",
    "entity": "print",
    "action": "print.locked",
    "ruTitle": "Печать: объект заблокирован",
    "enTitle": "Print: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "PRINT_TIMEOUT_096",
    "entity": "print",
    "action": "print.timeout",
    "ruTitle": "Печать: таймаут",
    "enTitle": "Print: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "PRINT_IO_097",
    "entity": "print",
    "action": "print.io",
    "ruTitle": "Печать: ошибка ввода-вывода",
    "enTitle": "Print: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "PRINT_PARSE_098",
    "entity": "print",
    "action": "print.parse",
    "ruTitle": "Печать: ошибка разбора",
    "enTitle": "Print: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "PRINT_RANGE_099",
    "entity": "print",
    "action": "print.range",
    "ruTitle": "Печать: вне допустимого диапазона",
    "enTitle": "Print: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "PRINT_EMPTY_100",
    "entity": "print",
    "action": "print.empty",
    "ruTitle": "Печать: пустое значение",
    "enTitle": "Print: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "TSD_NOT_FOUND_101",
    "entity": "tsd",
    "action": "tsd.not_found",
    "ruTitle": "ТСД: не найден",
    "enTitle": "Handheld: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "TSD_INVALID_102",
    "entity": "tsd",
    "action": "tsd.invalid",
    "ruTitle": "ТСД: некорректные данные",
    "enTitle": "Handheld: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "TSD_DENIED_103",
    "entity": "tsd",
    "action": "tsd.denied",
    "ruTitle": "ТСД: недостаточно прав",
    "enTitle": "Handheld: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "TSD_CONFLICT_104",
    "entity": "tsd",
    "action": "tsd.conflict",
    "ruTitle": "ТСД: конфликт данных",
    "enTitle": "Handheld: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "TSD_LOCKED_105",
    "entity": "tsd",
    "action": "tsd.locked",
    "ruTitle": "ТСД: объект заблокирован",
    "enTitle": "Handheld: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "TSD_TIMEOUT_106",
    "entity": "tsd",
    "action": "tsd.timeout",
    "ruTitle": "ТСД: таймаут",
    "enTitle": "Handheld: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "TSD_IO_107",
    "entity": "tsd",
    "action": "tsd.io",
    "ruTitle": "ТСД: ошибка ввода-вывода",
    "enTitle": "Handheld: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "TSD_PARSE_108",
    "entity": "tsd",
    "action": "tsd.parse",
    "ruTitle": "ТСД: ошибка разбора",
    "enTitle": "Handheld: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "TSD_RANGE_109",
    "entity": "tsd",
    "action": "tsd.range",
    "ruTitle": "ТСД: вне допустимого диапазона",
    "enTitle": "Handheld: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "TSD_EMPTY_110",
    "entity": "tsd",
    "action": "tsd.empty",
    "ruTitle": "ТСД: пустое значение",
    "enTitle": "Handheld: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "BACKUP_NOT_FOUND_111",
    "entity": "backup",
    "action": "backup.not_found",
    "ruTitle": "Резерв: не найден",
    "enTitle": "Backup: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "BACKUP_INVALID_112",
    "entity": "backup",
    "action": "backup.invalid",
    "ruTitle": "Резерв: некорректные данные",
    "enTitle": "Backup: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "BACKUP_DENIED_113",
    "entity": "backup",
    "action": "backup.denied",
    "ruTitle": "Резерв: недостаточно прав",
    "enTitle": "Backup: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "BACKUP_CONFLICT_114",
    "entity": "backup",
    "action": "backup.conflict",
    "ruTitle": "Резерв: конфликт данных",
    "enTitle": "Backup: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "BACKUP_LOCKED_115",
    "entity": "backup",
    "action": "backup.locked",
    "ruTitle": "Резерв: объект заблокирован",
    "enTitle": "Backup: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "BACKUP_TIMEOUT_116",
    "entity": "backup",
    "action": "backup.timeout",
    "ruTitle": "Резерв: таймаут",
    "enTitle": "Backup: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "BACKUP_IO_117",
    "entity": "backup",
    "action": "backup.io",
    "ruTitle": "Резерв: ошибка ввода-вывода",
    "enTitle": "Backup: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "BACKUP_PARSE_118",
    "entity": "backup",
    "action": "backup.parse",
    "ruTitle": "Резерв: ошибка разбора",
    "enTitle": "Backup: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "BACKUP_RANGE_119",
    "entity": "backup",
    "action": "backup.range",
    "ruTitle": "Резерв: вне допустимого диапазона",
    "enTitle": "Backup: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "BACKUP_EMPTY_120",
    "entity": "backup",
    "action": "backup.empty",
    "ruTitle": "Резерв: пустое значение",
    "enTitle": "Backup: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "SETTINGS_NOT_FOUND_121",
    "entity": "settings",
    "action": "settings.not_found",
    "ruTitle": "Настройки: не найден",
    "enTitle": "Settings: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "SETTINGS_INVALID_122",
    "entity": "settings",
    "action": "settings.invalid",
    "ruTitle": "Настройки: некорректные данные",
    "enTitle": "Settings: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "SETTINGS_DENIED_123",
    "entity": "settings",
    "action": "settings.denied",
    "ruTitle": "Настройки: недостаточно прав",
    "enTitle": "Settings: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "SETTINGS_CONFLICT_124",
    "entity": "settings",
    "action": "settings.conflict",
    "ruTitle": "Настройки: конфликт данных",
    "enTitle": "Settings: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "SETTINGS_LOCKED_125",
    "entity": "settings",
    "action": "settings.locked",
    "ruTitle": "Настройки: объект заблокирован",
    "enTitle": "Settings: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "SETTINGS_TIMEOUT_126",
    "entity": "settings",
    "action": "settings.timeout",
    "ruTitle": "Настройки: таймаут",
    "enTitle": "Settings: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "SETTINGS_IO_127",
    "entity": "settings",
    "action": "settings.io",
    "ruTitle": "Настройки: ошибка ввода-вывода",
    "enTitle": "Settings: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "SETTINGS_PARSE_128",
    "entity": "settings",
    "action": "settings.parse",
    "ruTitle": "Настройки: ошибка разбора",
    "enTitle": "Settings: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "SETTINGS_RANGE_129",
    "entity": "settings",
    "action": "settings.range",
    "ruTitle": "Настройки: вне допустимого диапазона",
    "enTitle": "Settings: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "SETTINGS_EMPTY_130",
    "entity": "settings",
    "action": "settings.empty",
    "ruTitle": "Настройки: пустое значение",
    "enTitle": "Settings: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "PROJECT_NOT_FOUND_131",
    "entity": "project",
    "action": "project.not_found",
    "ruTitle": "Проект: не найден",
    "enTitle": "Project: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "PROJECT_INVALID_132",
    "entity": "project",
    "action": "project.invalid",
    "ruTitle": "Проект: некорректные данные",
    "enTitle": "Project: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "PROJECT_DENIED_133",
    "entity": "project",
    "action": "project.denied",
    "ruTitle": "Проект: недостаточно прав",
    "enTitle": "Project: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "PROJECT_CONFLICT_134",
    "entity": "project",
    "action": "project.conflict",
    "ruTitle": "Проект: конфликт данных",
    "enTitle": "Project: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "PROJECT_LOCKED_135",
    "entity": "project",
    "action": "project.locked",
    "ruTitle": "Проект: объект заблокирован",
    "enTitle": "Project: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "PROJECT_TIMEOUT_136",
    "entity": "project",
    "action": "project.timeout",
    "ruTitle": "Проект: таймаут",
    "enTitle": "Project: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "PROJECT_IO_137",
    "entity": "project",
    "action": "project.io",
    "ruTitle": "Проект: ошибка ввода-вывода",
    "enTitle": "Project: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "PROJECT_PARSE_138",
    "entity": "project",
    "action": "project.parse",
    "ruTitle": "Проект: ошибка разбора",
    "enTitle": "Project: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "PROJECT_RANGE_139",
    "entity": "project",
    "action": "project.range",
    "ruTitle": "Проект: вне допустимого диапазона",
    "enTitle": "Project: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "PROJECT_EMPTY_140",
    "entity": "project",
    "action": "project.empty",
    "ruTitle": "Проект: пустое значение",
    "enTitle": "Project: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "SUPPLIER_NOT_FOUND_141",
    "entity": "supplier",
    "action": "supplier.not_found",
    "ruTitle": "Поставщик: не найден",
    "enTitle": "Supplier: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "SUPPLIER_INVALID_142",
    "entity": "supplier",
    "action": "supplier.invalid",
    "ruTitle": "Поставщик: некорректные данные",
    "enTitle": "Supplier: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "SUPPLIER_DENIED_143",
    "entity": "supplier",
    "action": "supplier.denied",
    "ruTitle": "Поставщик: недостаточно прав",
    "enTitle": "Supplier: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "SUPPLIER_CONFLICT_144",
    "entity": "supplier",
    "action": "supplier.conflict",
    "ruTitle": "Поставщик: конфликт данных",
    "enTitle": "Supplier: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "SUPPLIER_LOCKED_145",
    "entity": "supplier",
    "action": "supplier.locked",
    "ruTitle": "Поставщик: объект заблокирован",
    "enTitle": "Supplier: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "SUPPLIER_TIMEOUT_146",
    "entity": "supplier",
    "action": "supplier.timeout",
    "ruTitle": "Поставщик: таймаут",
    "enTitle": "Supplier: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "SUPPLIER_IO_147",
    "entity": "supplier",
    "action": "supplier.io",
    "ruTitle": "Поставщик: ошибка ввода-вывода",
    "enTitle": "Supplier: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "SUPPLIER_PARSE_148",
    "entity": "supplier",
    "action": "supplier.parse",
    "ruTitle": "Поставщик: ошибка разбора",
    "enTitle": "Supplier: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "SUPPLIER_RANGE_149",
    "entity": "supplier",
    "action": "supplier.range",
    "ruTitle": "Поставщик: вне допустимого диапазона",
    "enTitle": "Supplier: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "SUPPLIER_EMPTY_150",
    "entity": "supplier",
    "action": "supplier.empty",
    "ruTitle": "Поставщик: пустое значение",
    "enTitle": "Supplier: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "COUNTERPARTY_NOT_FOUND_151",
    "entity": "counterparty",
    "action": "counterparty.not_found",
    "ruTitle": "Контрагент: не найден",
    "enTitle": "Counterparty: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "COUNTERPARTY_INVALID_152",
    "entity": "counterparty",
    "action": "counterparty.invalid",
    "ruTitle": "Контрагент: некорректные данные",
    "enTitle": "Counterparty: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "COUNTERPARTY_DENIED_153",
    "entity": "counterparty",
    "action": "counterparty.denied",
    "ruTitle": "Контрагент: недостаточно прав",
    "enTitle": "Counterparty: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "COUNTERPARTY_CONFLICT_154",
    "entity": "counterparty",
    "action": "counterparty.conflict",
    "ruTitle": "Контрагент: конфликт данных",
    "enTitle": "Counterparty: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "COUNTERPARTY_LOCKED_155",
    "entity": "counterparty",
    "action": "counterparty.locked",
    "ruTitle": "Контрагент: объект заблокирован",
    "enTitle": "Counterparty: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "COUNTERPARTY_TIMEOUT_156",
    "entity": "counterparty",
    "action": "counterparty.timeout",
    "ruTitle": "Контрагент: таймаут",
    "enTitle": "Counterparty: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "COUNTERPARTY_IO_157",
    "entity": "counterparty",
    "action": "counterparty.io",
    "ruTitle": "Контрагент: ошибка ввода-вывода",
    "enTitle": "Counterparty: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "COUNTERPARTY_PARSE_158",
    "entity": "counterparty",
    "action": "counterparty.parse",
    "ruTitle": "Контрагент: ошибка разбора",
    "enTitle": "Counterparty: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "COUNTERPARTY_RANGE_159",
    "entity": "counterparty",
    "action": "counterparty.range",
    "ruTitle": "Контрагент: вне допустимого диапазона",
    "enTitle": "Counterparty: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "COUNTERPARTY_EMPTY_160",
    "entity": "counterparty",
    "action": "counterparty.empty",
    "ruTitle": "Контрагент: пустое значение",
    "enTitle": "Counterparty: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "UNIT_NOT_FOUND_161",
    "entity": "unit",
    "action": "unit.not_found",
    "ruTitle": "Единица: не найден",
    "enTitle": "Unit: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "UNIT_INVALID_162",
    "entity": "unit",
    "action": "unit.invalid",
    "ruTitle": "Единица: некорректные данные",
    "enTitle": "Unit: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "UNIT_DENIED_163",
    "entity": "unit",
    "action": "unit.denied",
    "ruTitle": "Единица: недостаточно прав",
    "enTitle": "Unit: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "UNIT_CONFLICT_164",
    "entity": "unit",
    "action": "unit.conflict",
    "ruTitle": "Единица: конфликт данных",
    "enTitle": "Unit: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "UNIT_LOCKED_165",
    "entity": "unit",
    "action": "unit.locked",
    "ruTitle": "Единица: объект заблокирован",
    "enTitle": "Unit: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "UNIT_TIMEOUT_166",
    "entity": "unit",
    "action": "unit.timeout",
    "ruTitle": "Единица: таймаут",
    "enTitle": "Unit: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "UNIT_IO_167",
    "entity": "unit",
    "action": "unit.io",
    "ruTitle": "Единица: ошибка ввода-вывода",
    "enTitle": "Unit: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "UNIT_PARSE_168",
    "entity": "unit",
    "action": "unit.parse",
    "ruTitle": "Единица: ошибка разбора",
    "enTitle": "Unit: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "UNIT_RANGE_169",
    "entity": "unit",
    "action": "unit.range",
    "ruTitle": "Единица: вне допустимого диапазона",
    "enTitle": "Unit: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "UNIT_EMPTY_170",
    "entity": "unit",
    "action": "unit.empty",
    "ruTitle": "Единица: пустое значение",
    "enTitle": "Unit: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "CATEGORY_NOT_FOUND_171",
    "entity": "category",
    "action": "category.not_found",
    "ruTitle": "Категория: не найден",
    "enTitle": "Category: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "CATEGORY_INVALID_172",
    "entity": "category",
    "action": "category.invalid",
    "ruTitle": "Категория: некорректные данные",
    "enTitle": "Category: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "CATEGORY_DENIED_173",
    "entity": "category",
    "action": "category.denied",
    "ruTitle": "Категория: недостаточно прав",
    "enTitle": "Category: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "CATEGORY_CONFLICT_174",
    "entity": "category",
    "action": "category.conflict",
    "ruTitle": "Категория: конфликт данных",
    "enTitle": "Category: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "CATEGORY_LOCKED_175",
    "entity": "category",
    "action": "category.locked",
    "ruTitle": "Категория: объект заблокирован",
    "enTitle": "Category: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "CATEGORY_TIMEOUT_176",
    "entity": "category",
    "action": "category.timeout",
    "ruTitle": "Категория: таймаут",
    "enTitle": "Category: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "CATEGORY_IO_177",
    "entity": "category",
    "action": "category.io",
    "ruTitle": "Категория: ошибка ввода-вывода",
    "enTitle": "Category: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "CATEGORY_PARSE_178",
    "entity": "category",
    "action": "category.parse",
    "ruTitle": "Категория: ошибка разбора",
    "enTitle": "Category: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "CATEGORY_RANGE_179",
    "entity": "category",
    "action": "category.range",
    "ruTitle": "Категория: вне допустимого диапазона",
    "enTitle": "Category: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "CATEGORY_EMPTY_180",
    "entity": "category",
    "action": "category.empty",
    "ruTitle": "Категория: пустое значение",
    "enTitle": "Category: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "AUDIT_NOT_FOUND_181",
    "entity": "audit",
    "action": "audit.not_found",
    "ruTitle": "Журнал: не найден",
    "enTitle": "Audit: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "AUDIT_INVALID_182",
    "entity": "audit",
    "action": "audit.invalid",
    "ruTitle": "Журнал: некорректные данные",
    "enTitle": "Audit: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "AUDIT_DENIED_183",
    "entity": "audit",
    "action": "audit.denied",
    "ruTitle": "Журнал: недостаточно прав",
    "enTitle": "Audit: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "AUDIT_CONFLICT_184",
    "entity": "audit",
    "action": "audit.conflict",
    "ruTitle": "Журнал: конфликт данных",
    "enTitle": "Audit: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "AUDIT_LOCKED_185",
    "entity": "audit",
    "action": "audit.locked",
    "ruTitle": "Журнал: объект заблокирован",
    "enTitle": "Audit: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "AUDIT_TIMEOUT_186",
    "entity": "audit",
    "action": "audit.timeout",
    "ruTitle": "Журнал: таймаут",
    "enTitle": "Audit: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "AUDIT_IO_187",
    "entity": "audit",
    "action": "audit.io",
    "ruTitle": "Журнал: ошибка ввода-вывода",
    "enTitle": "Audit: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "AUDIT_PARSE_188",
    "entity": "audit",
    "action": "audit.parse",
    "ruTitle": "Журнал: ошибка разбора",
    "enTitle": "Audit: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "AUDIT_RANGE_189",
    "entity": "audit",
    "action": "audit.range",
    "ruTitle": "Журнал: вне допустимого диапазона",
    "enTitle": "Audit: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "AUDIT_EMPTY_190",
    "entity": "audit",
    "action": "audit.empty",
    "ruTitle": "Журнал: пустое значение",
    "enTitle": "Audit: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "UPDATE_NOT_FOUND_191",
    "entity": "update",
    "action": "update.not_found",
    "ruTitle": "Обновление: не найден",
    "enTitle": "Update: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "UPDATE_INVALID_192",
    "entity": "update",
    "action": "update.invalid",
    "ruTitle": "Обновление: некорректные данные",
    "enTitle": "Update: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "UPDATE_DENIED_193",
    "entity": "update",
    "action": "update.denied",
    "ruTitle": "Обновление: недостаточно прав",
    "enTitle": "Update: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "UPDATE_CONFLICT_194",
    "entity": "update",
    "action": "update.conflict",
    "ruTitle": "Обновление: конфликт данных",
    "enTitle": "Update: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "UPDATE_LOCKED_195",
    "entity": "update",
    "action": "update.locked",
    "ruTitle": "Обновление: объект заблокирован",
    "enTitle": "Update: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "UPDATE_TIMEOUT_196",
    "entity": "update",
    "action": "update.timeout",
    "ruTitle": "Обновление: таймаут",
    "enTitle": "Update: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "UPDATE_IO_197",
    "entity": "update",
    "action": "update.io",
    "ruTitle": "Обновление: ошибка ввода-вывода",
    "enTitle": "Update: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "UPDATE_PARSE_198",
    "entity": "update",
    "action": "update.parse",
    "ruTitle": "Обновление: ошибка разбора",
    "enTitle": "Update: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "UPDATE_RANGE_199",
    "entity": "update",
    "action": "update.range",
    "ruTitle": "Обновление: вне допустимого диапазона",
    "enTitle": "Update: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "UPDATE_EMPTY_200",
    "entity": "update",
    "action": "update.empty",
    "ruTitle": "Обновление: пустое значение",
    "enTitle": "Update: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "NETWORK_NOT_FOUND_201",
    "entity": "network",
    "action": "network.not_found",
    "ruTitle": "Сеть: не найден",
    "enTitle": "Network: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "NETWORK_INVALID_202",
    "entity": "network",
    "action": "network.invalid",
    "ruTitle": "Сеть: некорректные данные",
    "enTitle": "Network: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "NETWORK_DENIED_203",
    "entity": "network",
    "action": "network.denied",
    "ruTitle": "Сеть: недостаточно прав",
    "enTitle": "Network: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "NETWORK_CONFLICT_204",
    "entity": "network",
    "action": "network.conflict",
    "ruTitle": "Сеть: конфликт данных",
    "enTitle": "Network: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "NETWORK_LOCKED_205",
    "entity": "network",
    "action": "network.locked",
    "ruTitle": "Сеть: объект заблокирован",
    "enTitle": "Network: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "NETWORK_TIMEOUT_206",
    "entity": "network",
    "action": "network.timeout",
    "ruTitle": "Сеть: таймаут",
    "enTitle": "Network: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "NETWORK_IO_207",
    "entity": "network",
    "action": "network.io",
    "ruTitle": "Сеть: ошибка ввода-вывода",
    "enTitle": "Network: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "NETWORK_PARSE_208",
    "entity": "network",
    "action": "network.parse",
    "ruTitle": "Сеть: ошибка разбора",
    "enTitle": "Network: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "NETWORK_RANGE_209",
    "entity": "network",
    "action": "network.range",
    "ruTitle": "Сеть: вне допустимого диапазона",
    "enTitle": "Network: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "NETWORK_EMPTY_210",
    "entity": "network",
    "action": "network.empty",
    "ruTitle": "Сеть: пустое значение",
    "enTitle": "Network: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "UI_NOT_FOUND_211",
    "entity": "ui",
    "action": "ui.not_found",
    "ruTitle": "Интерфейс: не найден",
    "enTitle": "UI: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "UI_INVALID_212",
    "entity": "ui",
    "action": "ui.invalid",
    "ruTitle": "Интерфейс: некорректные данные",
    "enTitle": "UI: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "UI_DENIED_213",
    "entity": "ui",
    "action": "ui.denied",
    "ruTitle": "Интерфейс: недостаточно прав",
    "enTitle": "UI: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "UI_CONFLICT_214",
    "entity": "ui",
    "action": "ui.conflict",
    "ruTitle": "Интерфейс: конфликт данных",
    "enTitle": "UI: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "UI_LOCKED_215",
    "entity": "ui",
    "action": "ui.locked",
    "ruTitle": "Интерфейс: объект заблокирован",
    "enTitle": "UI: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "UI_TIMEOUT_216",
    "entity": "ui",
    "action": "ui.timeout",
    "ruTitle": "Интерфейс: таймаут",
    "enTitle": "UI: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "UI_IO_217",
    "entity": "ui",
    "action": "ui.io",
    "ruTitle": "Интерфейс: ошибка ввода-вывода",
    "enTitle": "UI: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "UI_PARSE_218",
    "entity": "ui",
    "action": "ui.parse",
    "ruTitle": "Интерфейс: ошибка разбора",
    "enTitle": "UI: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "UI_RANGE_219",
    "entity": "ui",
    "action": "ui.range",
    "ruTitle": "Интерфейс: вне допустимого диапазона",
    "enTitle": "UI: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "UI_EMPTY_220",
    "entity": "ui",
    "action": "ui.empty",
    "ruTitle": "Интерфейс: пустое значение",
    "enTitle": "UI: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "IMPORT_NOT_FOUND_221",
    "entity": "import",
    "action": "import.not_found",
    "ruTitle": "Импорт: не найден",
    "enTitle": "Import: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "IMPORT_INVALID_222",
    "entity": "import",
    "action": "import.invalid",
    "ruTitle": "Импорт: некорректные данные",
    "enTitle": "Import: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "IMPORT_DENIED_223",
    "entity": "import",
    "action": "import.denied",
    "ruTitle": "Импорт: недостаточно прав",
    "enTitle": "Import: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "IMPORT_CONFLICT_224",
    "entity": "import",
    "action": "import.conflict",
    "ruTitle": "Импорт: конфликт данных",
    "enTitle": "Import: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "IMPORT_LOCKED_225",
    "entity": "import",
    "action": "import.locked",
    "ruTitle": "Импорт: объект заблокирован",
    "enTitle": "Import: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "IMPORT_TIMEOUT_226",
    "entity": "import",
    "action": "import.timeout",
    "ruTitle": "Импорт: таймаут",
    "enTitle": "Import: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "IMPORT_IO_227",
    "entity": "import",
    "action": "import.io",
    "ruTitle": "Импорт: ошибка ввода-вывода",
    "enTitle": "Import: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "IMPORT_PARSE_228",
    "entity": "import",
    "action": "import.parse",
    "ruTitle": "Импорт: ошибка разбора",
    "enTitle": "Import: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "IMPORT_RANGE_229",
    "entity": "import",
    "action": "import.range",
    "ruTitle": "Импорт: вне допустимого диапазона",
    "enTitle": "Import: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "IMPORT_EMPTY_230",
    "entity": "import",
    "action": "import.empty",
    "ruTitle": "Импорт: пустое значение",
    "enTitle": "Import: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "SERIAL_NOT_FOUND_231",
    "entity": "serial",
    "action": "serial.not_found",
    "ruTitle": "Серия: не найден",
    "enTitle": "Serial: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "SERIAL_INVALID_232",
    "entity": "serial",
    "action": "serial.invalid",
    "ruTitle": "Серия: некорректные данные",
    "enTitle": "Serial: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "SERIAL_DENIED_233",
    "entity": "serial",
    "action": "serial.denied",
    "ruTitle": "Серия: недостаточно прав",
    "enTitle": "Serial: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "SERIAL_CONFLICT_234",
    "entity": "serial",
    "action": "serial.conflict",
    "ruTitle": "Серия: конфликт данных",
    "enTitle": "Serial: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "SERIAL_LOCKED_235",
    "entity": "serial",
    "action": "serial.locked",
    "ruTitle": "Серия: объект заблокирован",
    "enTitle": "Serial: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "SERIAL_TIMEOUT_236",
    "entity": "serial",
    "action": "serial.timeout",
    "ruTitle": "Серия: таймаут",
    "enTitle": "Serial: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "SERIAL_IO_237",
    "entity": "serial",
    "action": "serial.io",
    "ruTitle": "Серия: ошибка ввода-вывода",
    "enTitle": "Serial: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "SERIAL_PARSE_238",
    "entity": "serial",
    "action": "serial.parse",
    "ruTitle": "Серия: ошибка разбора",
    "enTitle": "Serial: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "SERIAL_RANGE_239",
    "entity": "serial",
    "action": "serial.range",
    "ruTitle": "Серия: вне допустимого диапазона",
    "enTitle": "Serial: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "SERIAL_EMPTY_240",
    "entity": "serial",
    "action": "serial.empty",
    "ruTitle": "Серия: пустое значение",
    "enTitle": "Serial: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "LOT_NOT_FOUND_241",
    "entity": "lot",
    "action": "lot.not_found",
    "ruTitle": "Партия: не найден",
    "enTitle": "Lot: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "LOT_INVALID_242",
    "entity": "lot",
    "action": "lot.invalid",
    "ruTitle": "Партия: некорректные данные",
    "enTitle": "Lot: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "LOT_DENIED_243",
    "entity": "lot",
    "action": "lot.denied",
    "ruTitle": "Партия: недостаточно прав",
    "enTitle": "Lot: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "LOT_CONFLICT_244",
    "entity": "lot",
    "action": "lot.conflict",
    "ruTitle": "Партия: конфликт данных",
    "enTitle": "Lot: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "LOT_LOCKED_245",
    "entity": "lot",
    "action": "lot.locked",
    "ruTitle": "Партия: объект заблокирован",
    "enTitle": "Lot: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "LOT_TIMEOUT_246",
    "entity": "lot",
    "action": "lot.timeout",
    "ruTitle": "Партия: таймаут",
    "enTitle": "Lot: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "LOT_IO_247",
    "entity": "lot",
    "action": "lot.io",
    "ruTitle": "Партия: ошибка ввода-вывода",
    "enTitle": "Lot: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "LOT_PARSE_248",
    "entity": "lot",
    "action": "lot.parse",
    "ruTitle": "Партия: ошибка разбора",
    "enTitle": "Lot: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "LOT_RANGE_249",
    "entity": "lot",
    "action": "lot.range",
    "ruTitle": "Партия: вне допустимого диапазона",
    "enTitle": "Lot: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "LOT_EMPTY_250",
    "entity": "lot",
    "action": "lot.empty",
    "ruTitle": "Партия: пустое значение",
    "enTitle": "Lot: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "KIT_NOT_FOUND_251",
    "entity": "kit",
    "action": "kit.not_found",
    "ruTitle": "Комплект: не найден",
    "enTitle": "Kit: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "KIT_INVALID_252",
    "entity": "kit",
    "action": "kit.invalid",
    "ruTitle": "Комплект: некорректные данные",
    "enTitle": "Kit: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "KIT_DENIED_253",
    "entity": "kit",
    "action": "kit.denied",
    "ruTitle": "Комплект: недостаточно прав",
    "enTitle": "Kit: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "KIT_CONFLICT_254",
    "entity": "kit",
    "action": "kit.conflict",
    "ruTitle": "Комплект: конфликт данных",
    "enTitle": "Kit: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "KIT_LOCKED_255",
    "entity": "kit",
    "action": "kit.locked",
    "ruTitle": "Комплект: объект заблокирован",
    "enTitle": "Kit: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "KIT_TIMEOUT_256",
    "entity": "kit",
    "action": "kit.timeout",
    "ruTitle": "Комплект: таймаут",
    "enTitle": "Kit: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "KIT_IO_257",
    "entity": "kit",
    "action": "kit.io",
    "ruTitle": "Комплект: ошибка ввода-вывода",
    "enTitle": "Kit: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "KIT_PARSE_258",
    "entity": "kit",
    "action": "kit.parse",
    "ruTitle": "Комплект: ошибка разбора",
    "enTitle": "Kit: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "KIT_RANGE_259",
    "entity": "kit",
    "action": "kit.range",
    "ruTitle": "Комплект: вне допустимого диапазона",
    "enTitle": "Kit: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "KIT_EMPTY_260",
    "entity": "kit",
    "action": "kit.empty",
    "ruTitle": "Комплект: пустое значение",
    "enTitle": "Kit: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "RESERVE_NOT_FOUND_261",
    "entity": "reserve",
    "action": "reserve.not_found",
    "ruTitle": "Резерв: не найден",
    "enTitle": "Reserve: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "RESERVE_INVALID_262",
    "entity": "reserve",
    "action": "reserve.invalid",
    "ruTitle": "Резерв: некорректные данные",
    "enTitle": "Reserve: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "RESERVE_DENIED_263",
    "entity": "reserve",
    "action": "reserve.denied",
    "ruTitle": "Резерв: недостаточно прав",
    "enTitle": "Reserve: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "RESERVE_CONFLICT_264",
    "entity": "reserve",
    "action": "reserve.conflict",
    "ruTitle": "Резерв: конфликт данных",
    "enTitle": "Reserve: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "RESERVE_LOCKED_265",
    "entity": "reserve",
    "action": "reserve.locked",
    "ruTitle": "Резерв: объект заблокирован",
    "enTitle": "Reserve: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "RESERVE_TIMEOUT_266",
    "entity": "reserve",
    "action": "reserve.timeout",
    "ruTitle": "Резерв: таймаут",
    "enTitle": "Reserve: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "RESERVE_IO_267",
    "entity": "reserve",
    "action": "reserve.io",
    "ruTitle": "Резерв: ошибка ввода-вывода",
    "enTitle": "Reserve: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "RESERVE_PARSE_268",
    "entity": "reserve",
    "action": "reserve.parse",
    "ruTitle": "Резерв: ошибка разбора",
    "enTitle": "Reserve: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "RESERVE_RANGE_269",
    "entity": "reserve",
    "action": "reserve.range",
    "ruTitle": "Резерв: вне допустимого диапазона",
    "enTitle": "Reserve: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "RESERVE_EMPTY_270",
    "entity": "reserve",
    "action": "reserve.empty",
    "ruTitle": "Резерв: пустое значение",
    "enTitle": "Reserve: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "TRANSFER_NOT_FOUND_271",
    "entity": "transfer",
    "action": "transfer.not_found",
    "ruTitle": "Перемещение: не найден",
    "enTitle": "Transfer: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "TRANSFER_INVALID_272",
    "entity": "transfer",
    "action": "transfer.invalid",
    "ruTitle": "Перемещение: некорректные данные",
    "enTitle": "Transfer: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "TRANSFER_DENIED_273",
    "entity": "transfer",
    "action": "transfer.denied",
    "ruTitle": "Перемещение: недостаточно прав",
    "enTitle": "Transfer: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "TRANSFER_CONFLICT_274",
    "entity": "transfer",
    "action": "transfer.conflict",
    "ruTitle": "Перемещение: конфликт данных",
    "enTitle": "Transfer: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "TRANSFER_LOCKED_275",
    "entity": "transfer",
    "action": "transfer.locked",
    "ruTitle": "Перемещение: объект заблокирован",
    "enTitle": "Transfer: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "TRANSFER_TIMEOUT_276",
    "entity": "transfer",
    "action": "transfer.timeout",
    "ruTitle": "Перемещение: таймаут",
    "enTitle": "Transfer: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "TRANSFER_IO_277",
    "entity": "transfer",
    "action": "transfer.io",
    "ruTitle": "Перемещение: ошибка ввода-вывода",
    "enTitle": "Transfer: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "TRANSFER_PARSE_278",
    "entity": "transfer",
    "action": "transfer.parse",
    "ruTitle": "Перемещение: ошибка разбора",
    "enTitle": "Transfer: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "TRANSFER_RANGE_279",
    "entity": "transfer",
    "action": "transfer.range",
    "ruTitle": "Перемещение: вне допустимого диапазона",
    "enTitle": "Transfer: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "TRANSFER_EMPTY_280",
    "entity": "transfer",
    "action": "transfer.empty",
    "ruTitle": "Перемещение: пустое значение",
    "enTitle": "Transfer: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "INVENTORY_NOT_FOUND_281",
    "entity": "inventory",
    "action": "inventory.not_found",
    "ruTitle": "Ревизия: не найден",
    "enTitle": "Stocktake: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "INVENTORY_INVALID_282",
    "entity": "inventory",
    "action": "inventory.invalid",
    "ruTitle": "Ревизия: некорректные данные",
    "enTitle": "Stocktake: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "INVENTORY_DENIED_283",
    "entity": "inventory",
    "action": "inventory.denied",
    "ruTitle": "Ревизия: недостаточно прав",
    "enTitle": "Stocktake: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "INVENTORY_CONFLICT_284",
    "entity": "inventory",
    "action": "inventory.conflict",
    "ruTitle": "Ревизия: конфликт данных",
    "enTitle": "Stocktake: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "INVENTORY_LOCKED_285",
    "entity": "inventory",
    "action": "inventory.locked",
    "ruTitle": "Ревизия: объект заблокирован",
    "enTitle": "Stocktake: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "INVENTORY_TIMEOUT_286",
    "entity": "inventory",
    "action": "inventory.timeout",
    "ruTitle": "Ревизия: таймаут",
    "enTitle": "Stocktake: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "INVENTORY_IO_287",
    "entity": "inventory",
    "action": "inventory.io",
    "ruTitle": "Ревизия: ошибка ввода-вывода",
    "enTitle": "Stocktake: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "INVENTORY_PARSE_288",
    "entity": "inventory",
    "action": "inventory.parse",
    "ruTitle": "Ревизия: ошибка разбора",
    "enTitle": "Stocktake: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "INVENTORY_RANGE_289",
    "entity": "inventory",
    "action": "inventory.range",
    "ruTitle": "Ревизия: вне допустимого диапазона",
    "enTitle": "Stocktake: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "INVENTORY_EMPTY_290",
    "entity": "inventory",
    "action": "inventory.empty",
    "ruTitle": "Ревизия: пустое значение",
    "enTitle": "Stocktake: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  },
  {
    "code": "AUTOMATION_NOT_FOUND_291",
    "entity": "automation",
    "action": "automation.not_found",
    "ruTitle": "Автоматизация: не найден",
    "enTitle": "Automation: not found",
    "ruHint": "Объект отсутствует в справочнике или удалён.",
    "enHint": "Object is missing from the catalog or was deleted."
  },
  {
    "code": "AUTOMATION_INVALID_292",
    "entity": "automation",
    "action": "automation.invalid",
    "ruTitle": "Автоматизация: некорректные данные",
    "enTitle": "Automation: invalid data",
    "ruHint": "Проверьте формат и обязательные поля.",
    "enHint": "Check format and required fields."
  },
  {
    "code": "AUTOMATION_DENIED_293",
    "entity": "automation",
    "action": "automation.denied",
    "ruTitle": "Автоматизация: недостаточно прав",
    "enTitle": "Automation: insufficient permissions",
    "ruHint": "Роль или область ячеек не позволяет операцию.",
    "enHint": "Role or location scope blocks this operation."
  },
  {
    "code": "AUTOMATION_CONFLICT_294",
    "entity": "automation",
    "action": "automation.conflict",
    "ruTitle": "Автоматизация: конфликт данных",
    "enTitle": "Automation: data conflict",
    "ruHint": "Значение уже занято другим объектом.",
    "enHint": "Value is already used by another object."
  },
  {
    "code": "AUTOMATION_LOCKED_295",
    "entity": "automation",
    "action": "automation.locked",
    "ruTitle": "Автоматизация: объект заблокирован",
    "enTitle": "Automation: object locked",
    "ruHint": "Дождитесь завершения другой операции.",
    "enHint": "Wait for the other operation to finish."
  },
  {
    "code": "AUTOMATION_TIMEOUT_296",
    "entity": "automation",
    "action": "automation.timeout",
    "ruTitle": "Автоматизация: таймаут",
    "enTitle": "Automation: timeout",
    "ruHint": "Операция превысила лимит времени.",
    "enHint": "The operation exceeded the time limit."
  },
  {
    "code": "AUTOMATION_IO_297",
    "entity": "automation",
    "action": "automation.io",
    "ruTitle": "Автоматизация: ошибка ввода-вывода",
    "enTitle": "Automation: I/O error",
    "ruHint": "Проверьте диск, путь и права файловой системы.",
    "enHint": "Check disk, path and filesystem permissions."
  },
  {
    "code": "AUTOMATION_PARSE_298",
    "entity": "automation",
    "action": "automation.parse",
    "ruTitle": "Автоматизация: ошибка разбора",
    "enTitle": "Automation: parse error",
    "ruHint": "Данные повреждены или в неожиданном формате.",
    "enHint": "Data is corrupted or in an unexpected format."
  },
  {
    "code": "AUTOMATION_RANGE_299",
    "entity": "automation",
    "action": "automation.range",
    "ruTitle": "Автоматизация: вне допустимого диапазона",
    "enTitle": "Automation: out of range",
    "ruHint": "Значение выходит за допустимые пределы.",
    "enHint": "Value is outside allowed limits."
  },
  {
    "code": "AUTOMATION_EMPTY_300",
    "entity": "automation",
    "action": "automation.empty",
    "ruTitle": "Автоматизация: пустое значение",
    "enTitle": "Automation: empty value",
    "ruHint": "Заполните обязательное поле.",
    "enHint": "Fill in the required field."
  }
];

type Matcher = ErrorCatalogEntry & { matchSrc: string };

const MATCHER_DEFS: Matcher[] = [
  {
    "code": "ITEM_BARCODE_UNKNOWN",
    "entity": "item",
    "action": "item.barcode.unknown",
    "ruTitle": "Штрихкод не найден в каталоге",
    "enTitle": "Barcode not found in catalog",
    "ruHint": "Откройте карточку нового товара или проверьте префикс кода (#70# и цифры).",
    "enHint": "Open a new item card or check the code prefix (#70# vs digits).",
    "matchSrc": "штрихкод не найден|barcode not found|добавьте новый товар|add a new item"
  },
  {
    "code": "ITEM_BARCODE_TAKEN",
    "entity": "item",
    "action": "item.barcode.taken",
    "ruTitle": "Штрихкод уже занят",
    "enTitle": "Barcode already taken",
    "ruHint": "Код привязан к другому товару или ячейке.",
    "enHint": "Code is linked to another item or bin.",
    "matchSrc": "штрихкод .+ уже"
  },
  {
    "code": "STOCK_INSUFFICIENT",
    "entity": "stock",
    "action": "stock.insufficient",
    "ruTitle": "Недостаточно остатка",
    "enTitle": "Insufficient stock",
    "ruHint": "Нельзя списать больше, чем есть в ячейке с учётом резерва.",
    "enHint": "Cannot issue more than available in the bin after reserves.",
    "matchSrc": "недостаточно остат|не хватает остат|insufficient stock|insufficient qty"
  },
  {
    "code": "SCANNER_PORT",
    "entity": "scanner",
    "action": "scanner.port",
    "ruTitle": "Порт сканера недоступен",
    "enTitle": "Scanner port unavailable",
    "ruHint": "Проверьте COM-порт, кабель и профиль разделителя.",
    "enHint": "Check COM port, cable and delimiter profile.",
    "matchSrc": "не удалось открыть|порт сканер|scanner port"
  },
  {
    "code": "SESSION_REQUIRED",
    "entity": "session",
    "action": "session.required",
    "ruTitle": "Нет активной сессии",
    "enTitle": "No active session",
    "ruHint": "Войдите в организацию заново.",
    "enHint": "Sign in to the organization again.",
    "matchSrc": "нет активной сессии|no active session|requireSession"
  },
  {
    "code": "DB_LOCKED",
    "entity": "db",
    "action": "db.locked",
    "ruTitle": "База занята",
    "enTitle": "Database busy",
    "ruHint": "SQLite ждёт другую запись. Повторите через секунду.",
    "enHint": "SQLite is waiting on another write. Retry in a second.",
    "matchSrc": "database is locked|база занята|SQLITE_BUSY"
  },
  {
    "code": "ACL_LOCATION",
    "entity": "acl",
    "action": "acl.location",
    "ruTitle": "Ячейка вне области прав",
    "enTitle": "Bin outside ACL scope",
    "ruHint": "Операция запрещена для этой ячейки по ACL.",
    "enHint": "Operation denied for this bin by ACL.",
    "matchSrc": "вне области|location scope|acl"
  },
  {
    "code": "UPDATE_FAILED",
    "entity": "update",
    "action": "update.failed",
    "ruTitle": "Ошибка обновления",
    "enTitle": "Update failed",
    "ruHint": "Проверьте сеть и GitHub Releases, затем повторите.",
    "enHint": "Check network and GitHub Releases, then retry.",
    "matchSrc": "ошибка обновл|update failed"
  },
  {
    "code": "BACKUP_FAILED",
    "entity": "backup",
    "action": "backup.failed",
    "ruTitle": "Ошибка резервной копии",
    "enTitle": "Backup failed",
    "ruHint": "Проверьте место на диске и путь каталога копий.",
    "enHint": "Check free disk space and backup folder path.",
    "matchSrc": "резервн|backup failed"
  },
  {
    "code": "PRINT_FAILED",
    "entity": "print",
    "action": "print.failed",
    "ruTitle": "Ошибка печати",
    "enTitle": "Print failed",
    "ruHint": "Проверьте принтер и шаблон этикетки.",
    "enHint": "Check the printer and label template.",
    "matchSrc": "печат|print failed"
  }
];

const MATCHERS: Array<ErrorCatalogEntry & { match: RegExp }> = MATCHER_DEFS.map((row) => ({
  code: row.code,
  entity: row.entity,
  action: row.action,
  ruTitle: row.ruTitle,
  enTitle: row.enTitle,
  ruHint: row.ruHint,
  enHint: row.enHint,
  match: new RegExp(row.matchSrc, 'i'),
}));

export function titleForError(entry: ErrorCatalogEntry, locale: 'ru' | 'en') {
  return locale === 'en' ? entry.enTitle : entry.ruTitle;
}

export function hintForError(entry: ErrorCatalogEntry, locale: 'ru' | 'en') {
  return locale === 'en' ? entry.enHint : entry.ruHint;
}

export function entityLabel(entity: string, locale: 'ru' | 'en') {
  const map: Record<string, [string, string]> = {
  "item": ["Товар", "Item"],
  "stock": ["Склад", "Stock"],
  "scanner": ["Сканер", "Scanner"],
  "location": ["Адрес", "Location"],
  "session": ["Сессия", "Session"],
  "acl": ["Права", "ACL"],
  "db": ["База", "Database"],
  "purchase": ["Закупка", "Purchase"],
  "document": ["Документ", "Document"],
  "print": ["Печать", "Print"],
  "tsd": ["ТСД", "Handheld"],
  "backup": ["Резерв", "Backup"],
  "settings": ["Настройки", "Settings"],
  "project": ["Проект", "Project"],
  "supplier": ["Поставщик", "Supplier"],
  "counterparty": ["Контрагент", "Counterparty"],
  "unit": ["Единица", "Unit"],
  "category": ["Категория", "Category"],
  "audit": ["Журнал", "Audit"],
  "update": ["Обновление", "Update"],
  "network": ["Сеть", "Network"],
  "ui": ["Интерфейс", "UI"],
  "import": ["Импорт", "Import"],
  "serial": ["Серия", "Serial"],
  "lot": ["Партия", "Lot"],
  "kit": ["Комплект", "Kit"],
  "reserve": ["Резерв", "Reserve"],
  "transfer": ["Перемещение", "Transfer"],
  "inventory": ["Ревизия", "Stocktake"],
  "automation": ["Автоматизация", "Automation"],
    app: ['Приложение', 'Application'],
  };
  const pair = map[entity];
  if (!pair) return entity || '—';
  return locale === 'en' ? pair[1] : pair[0];
}

export function resolveErrorEntry(text: string, action?: string): ErrorCatalogEntry | null {
  const raw = String(text || '').trim();
  const act = String(action || '').trim();
  for (const row of MATCHERS) {
    if (row.match.test(raw) || (act && row.action === act)) return row;
  }
  if (act) {
    const byAction = ERROR_CATALOG.find((row) => row.action === act || act.startsWith(`${row.action}.`));
    if (byAction) return byAction;
    const ent = act.split('.')[0];
    const byEntity = ERROR_CATALOG.find((row) => row.entity === ent && /error|fail|denied|invalid/i.test(act));
    if (byEntity) return byEntity;
  }
  if (/не найден|not found/i.test(raw)) {
    return ERROR_CATALOG.find((row) => row.code.includes('NOT_FOUND')) || null;
  }
  if (/недостаточно прав|denied|forbidden/i.test(raw)) {
    return ERROR_CATALOG.find((row) => row.code.includes('DENIED')) || null;
  }
  if (/не удалось|failed|error/i.test(raw)) {
    return ERROR_CATALOG.find((row) => row.entity === 'ui') || ERROR_CATALOG[0] || null;
  }
  return null;
}

export function actionLabelFromCatalog(action: string, locale: 'ru' | 'en'): string | null {
  const hit = ERROR_CATALOG.find((row) => row.action === action)
    || MATCHERS.find((row) => row.action === action);
  if (!hit) return null;
  return titleForError(hit, locale);
}

export const ERROR_CATALOG_SIZE = ERROR_CATALOG.length;
