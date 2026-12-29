import type { LegalDoc } from './types';

const ISSUES_URL = 'https://github.com/namcao502/last-card/issues';

export const privacy: LegalDoc = {
  title: 'Chính sách quyền riêng tư',
  updated: 'Ngày hiệu lực: 2026-12-10',
  sections: [
    {
      heading: '1. Tổng quan',
      paragraphs: [
        'Last Card là trò chơi bài nhiều người miễn phí. Chính sách này giải thích ứng dụng thu thập gì và dùng ra sao. Chúng tôi không hiển thị quảng cáo, không dùng công cụ phân tích và không bán dữ liệu của bạn.',
      ],
    },
    {
      heading: '2. Đăng nhập bằng Google',
      paragraphs: [
        'Bạn đăng nhập bằng tài khoản Google. Firebase Authentication lưu mã tài khoản (uid), tên hiển thị, địa chỉ email và ảnh đại diện của bạn.',
        'Bản thân ứng dụng chỉ dùng tên hiển thị Google làm biệt danh mặc định, bạn có thể đổi trước khi chơi.',
      ],
    },
    {
      heading: '3. Dữ liệu ván chơi và việc xóa',
      paragraphs: [
        'Khi chơi, ứng dụng lưu phòng, chỗ ngồi, bài trên tay và trạng thái ván đấu cần thiết để vận hành trò chơi. Tất cả được xóa cùng lúc khi người chơi thật cuối cùng rời phòng, hoặc khi không có ai trực tuyến trong phòng suốt 30 phút.',
        'Mỗi phòng còn giữ một bản ghi nhỏ cho từng người chơi (participants) để mỗi người chỉ được quay lại một lần sau khi rời. Bản ghi này bị xóa cùng phòng.',
        'Để chống lạm dụng, máy chủ đếm số lần mỗi tài khoản thực hiện thao tác trong ván chơi mỗi phút. Bộ đếm của một phòng được lưu theo mã tài khoản trong phòng đó và bị xóa cùng phòng. Bộ đếm số lần tạo phòng được lưu theo mã tài khoản trong một thư mục trung tâm và không tự động bị xóa.',
      ],
    },
    {
      heading: '4. Trò chuyện',
      paragraphs: [
        'Tin nhắn trò chuyện dài tối đa 280 ký tự. Mọi người trong phòng đều đọc được và tin nhắn bị xóa cùng phòng.',
      ],
    },
    {
      heading: '5. Báo cáo tin nhắn',
      paragraphs: [
        'Nếu bạn báo cáo một tin nhắn, một bản sao của tin nhắn được lưu trong phòng cùng người báo cáo, người bị báo cáo và thời gian, và bị xóa cùng phòng. Máy chủ cũng ghi báo cáo vào nhật ký để quản trị viên của ứng dụng xem xét; người chơi không đọc được báo cáo hay nhật ký.',
      ],
    },
    {
      heading: '6. Dữ liệu trên thiết bị của bạn',
      paragraphs: [
        'Trình duyệt lưu biệt danh, cài đặt âm thanh, nhạc nền và danh sách người bị chặn trong bộ nhớ cục bộ (các khóa: nickname, lc-sound, lc-music, lc-blocked), và lựa chọn ngôn ngữ trong một cookie.',
        'Service worker chỉ lưu trang chủ để ứng dụng hiển thị được khi bạn ngoại tuyến. Dữ liệu ván chơi không bao giờ được lưu đệm.',
      ],
    },
    {
      heading: '7. Dịch vụ bên thứ ba',
      paragraphs: [
        'Ứng dụng chạy trên Cloudflare Workers và Durable Objects, nơi lưu trữ trang web và dữ liệu ván chơi nêu trên. Đăng nhập chỉ dùng Firebase Authentication (Google). Cloudflare và Google xử lý dữ liệu của bạn theo điều khoản và chính sách riêng của họ.',
      ],
    },
    {
      heading: '8. Liên hệ và yêu cầu xóa dữ liệu',
      paragraphs: [
        `Để đặt câu hỏi hoặc yêu cầu xóa dữ liệu, hãy tạo một issue tại ${ISSUES_URL}. Chúng tôi không dùng email cho việc này.`,
      ],
    },
  ],
};

export const terms: LegalDoc = {
  title: 'Điều khoản dịch vụ',
  updated: 'Ngày hiệu lực: 2026-12-10',
  sections: [
    {
      heading: '1. Chấp nhận điều khoản',
      paragraphs: ['Khi đăng nhập hoặc chơi Last Card, bạn đồng ý với các điều khoản này. Nếu không đồng ý, vui lòng không sử dụng ứng dụng.'],
    },
    {
      heading: '2. Miễn phí',
      paragraphs: ['Last Card miễn phí. Ứng dụng được cung cấp nguyên trạng, không đảm bảo luôn hoạt động, không gián đoạn hay không có lỗi.'],
    },
    {
      heading: '3. Tài khoản của bạn',
      paragraphs: ['Bạn đăng nhập bằng Google. Bạn chịu trách nhiệm về mọi hoạt động trên tài khoản và về việc chọn biệt danh không xúc phạm.'],
    },
    {
      heading: '4. Sử dụng hợp lý',
      paragraphs: [
        'Không quấy rối hoặc xúc phạm người chơi khác, không gửi tin rác, không gian lận và không khai thác lỗi. Không cố gây gián đoạn dịch vụ hoặc truy cập dữ liệu không phải của bạn.',
        'Người chơi có thể chặn người khác và chủ phòng có thể tắt chat của người chơi. Tài khoản vi phạm có thể bị hạn chế.',
      ],
    },
    {
      heading: '5. Phòng và dữ liệu ván chơi',
      paragraphs: ['Phòng có thể bị xóa bất cứ lúc nào, kể cả khi đang chơi, chẳng hạn khi phòng không hoạt động hoặc khi chúng tôi bảo trì dịch vụ.'],
    },
    {
      heading: '6. Nội dung trò chuyện',
      paragraphs: ['Nội dung bạn viết trong chat thuộc về bạn. Bạn chịu trách nhiệm về nội dung đó và cho phép những người chơi khác trong phòng xem nó.'],
    },
    {
      heading: '7. Không liên kết',
      paragraphs: ['"Last Card" là một dự án độc lập, không liên kết, không được bảo trợ hay xác nhận bởi bất kỳ game bài hay nhà phát hành nào khác.'],
    },
    {
      heading: '8. Thay đổi và liên hệ',
      paragraphs: [
        'Chúng tôi có thể cập nhật các điều khoản này. Thay đổi được thông báo qua ngày hiệu lực ở đầu trang.',
        `Câu hỏi có thể gửi qua ${ISSUES_URL}.`,
      ],
    },
  ],
};
