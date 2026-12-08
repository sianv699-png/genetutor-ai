// Заголовок вкладки и описание страницы (сама страница — клиентский компонент и не может их экспортировать)
export const metadata = {
  title: "Клинические кейсы",
  description: "Разбор реальных мутаций генов HBB и TP53 по уровням сложности.",
};

export default function Layout({ children }) {
  return children;
}
