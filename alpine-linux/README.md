Chọn **một trong hai cách**: tạo hệ thống cho Raspberry Pi 5 thật trên Ubuntu, hoặc dùng QEMU giả lập Pi 4 để cài và thử khởi động từ USB. Nếu Alpine đã chạy, bạn có thể đi thẳng đến phần thiết lập Bash, [quản lý Wi-Fi trên Pi](#section-8) hoặc [điều khiển quạt PWM trên Pi 5](#section-13) mà không cần cài lại.

Mỗi khối có thể sao chép trực tiếp vào terminal. Không cần lưu thành tệp `.sh`. Đọc toàn bộ khối trước khi chạy, nhất là các lệnh dùng `sudo`.

> **Cảnh báo mất dữ liệu:** cài lên ổ thật sẽ xóa các phân vùng hiện có. Sao lưu trước, đối chiếu dung lượng, model và serial. Nếu chưa chắc chắn, hãy chọn chế độ tạo ảnh và không kết nối ổ đích.

## Chuẩn bị trên Ubuntu

Dùng Bash trên Ubuntu x86_64 có Internet và quyền `sudo`. Các lệnh bên dưới dùng Alpine 3.25.0 ARM64. Kiểm tra ổ đĩa và khóa SSH công khai của bạn:

```shell
lsblk -e7 -o PATH,SIZE,MODEL,SERIAL,TYPE,MOUNTPOINTS
ssh-keygen -lf "$HOME/.ssh/id_ed25519.pub"
```

Nếu chưa có cặp khóa, tạo khóa Ed25519 bằng `ssh-keygen -t ed25519`. Không ghi đè khóa đang dùng. Cài công cụ cho Pi 5:

```shell
sudo apt update && sudo apt install -y curl dosfstools e2fsprogs fdisk util-linux openssh-client openssl python3 udev qemu-user qemu-user-binfmt
```

## Cách A · Cài Alpine lên Raspberry Pi 5

Chạy khối dưới đây từ tài khoản Ubuntu thông thường. Giữ `mode=image` để tạo ảnh raw 4 GiB trong `/var/tmp`. Cần thêm dung lượng cho hệ thống tạm. Chỉ đổi dòng đầu thành `mode=disk` khi muốn cài trực tiếp lên thẻ SD hoặc ổ đĩa thật.

1. Với `disk`, chọn **cả ổ**, không chọn phân vùng. Tháo mount các phân vùng đích trước khi chạy. Bước xác nhận cuối yêu cầu nhập `XOA` kèm đúng đường dẫn ổ.
2. Nhập hostname, múi giờ và đường dẫn tuyệt đối đến khóa **công khai** `.pub`.
3. Để trống tên Wi-Fi nếu dùng Ethernet DHCP. Với Wi-Fi WPA2, chọn DHCP hoặc nhập IPv4 kèm prefix, gateway và DNS.
4. Đặt mật khẩu root cho màn hình Pi. SSH chỉ nhận khóa, không dùng mật khẩu này.

```shell
mode=image
(
  case "$mode" in
    image) set -- --image ;;
    disk) set -- ;;
    *) echo 'Chọn image hoặc disk'; exit 1 ;;
  esac
  sudo bash -c "$(cat <<'PI5_INSTALL'
# Ubuntu x86_64: cài Alpine Linux ARM64 (sys) cho Raspberry Pi 5.
set +x
set -Eeuo pipefail
export LC_ALL=C

usage() {
    cat <<'EOF'
Chế độ cài Alpine cho Pi 5:
  Mặc định: cài mới lên thẻ SD hoặc ổ đĩa không chứa hệ thống đang chạy.
  Toàn bộ dữ liệu trên ổ đích sẽ bị xóa sau xác nhận.
  --image : tạo ảnh raw 4 GiB trong /var/tmp, không ghi lên thẻ thật.
Cần Internet, sudo và khóa SSH công khai. Chạy bằng tài khoản Ubuntu của bạn.
Wi-Fi WPA2-Personal hoặc bỏ qua để dùng Ethernet DHCP. SSH chỉ nhận khóa.
EOF
}
fail() { printf 'Lỗi: %s\n' "$*" >&2; exit 1; }
ask() {
    local answer
    IFS= read -r -p "$1${2:+ [$2]}: " answer || fail 'Đã hủy nhập liệu.'
    printf '%s' "${answer:-${2:-}}"
}
[[ $# -le 1 ]] || { usage; exit 2; }
case ${1:-} in
    -h|--help) usage; exit 0 ;;
    --image) image=1 ;;
    '') image=0 ;;
    *) usage; exit 2 ;;
esac
[[ -t 0 ]] || fail 'Hãy chạy trong terminal tương tác.'
(( EUID == 0 )) || fail "Cần quyền root."
user=${SUDO_USER:-root}
home=$(getent passwd "$user" | cut -d: -f6)
[[ -d $home ]] || fail 'Không tìm thấy thư mục người dùng.'
for tool in curl sha256sum tar lsblk sfdisk blockdev udevadm mkfs.vfat mkfs.ext4 fsck.vfat e2fsck blkid ssh-keygen openssl python3 chroot mount umount runuser; do
    command -v "$tool" >/dev/null || fail "Thiếu $tool. Cài: sudo apt install curl dosfstools e2fsprogs fdisk util-linux openssh-client openssl python3 udev"
done

# Xét cả cây thiết bị, kể cả phân vùng và LVM/dm-crypt, không dựa vào tên ổ hay cờ RM.
check_disk() {
    local mounts node
    [[ -b $disk && $(lsblk -dnro TYPE "$disk") == disk ]] || fail 'Phải chọn cả ổ đĩa, không chọn phân vùng.'
    [[ $(blockdev --getdiskseq "$disk") == "$seq" && $(blockdev --getsize64 "$disk") == "$bytes" ]] || fail 'Thiết bị đã thay đổi. Hãy chạy lại.'
    mounts=$(lsblk -nrpo MOUNTPOINTS "$disk") || fail 'Không kiểm tra được các điểm mount.'
    if grep -Eq '^/(boot(/efi)?|usr|var|home)?$' <<<"$mounts"; then
        fail "$disk chứa hệ thống đang chạy. Không được xóa ổ này."
    fi
    [[ -z ${mounts//[[:space:]]/} ]] || fail "$disk đang mount hoặc dùng làm swap. Hãy kiểm tra bằng lsblk trước khi chạy lại."
    [[ $(blockdev --getro "$disk") == 0 ]] || fail 'Ổ đích đang khóa ghi.'
    (( bytes >= 3700000000 && bytes <= 2199023255040 )) || fail 'Cần ổ 4 GB đến 2 TB.'
    while read -r node; do
        [[ -z $(ls -A "/sys/class/block/$node/holders") ]] || fail "$node đang được sử dụng."
    done < <(lsblk -nro KNAME "$disk")
}

usage
if (( ! image )); then
    lsblk -e7 -o PATH,SIZE,MODEL,SERIAL,TRAN,RM,TYPE,MOUNTPOINTS
    disk=$(ask 'Đường dẫn ổ đích (ví dụ /dev/sda, không có mặc định)')
    [[ $disk =~ ^/dev/[[:alnum:]_-]+$ && -b $disk ]] || fail 'Thiết bị không hợp lệ.'
    part=$disk; [[ $disk != *[0-9] ]] || part=${disk}p
    seq=$(blockdev --getdiskseq "$disk")
    bytes=$(blockdev --getsize64 "$disk")
    check_disk
fi
hostname_pi=$(ask 'Hostname' alpine-pi5)
[[ $hostname_pi =~ ^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$ ]] || fail 'Hostname không hợp lệ.'
zone=$(ask 'Múi giờ' Asia/Ho_Chi_Minh)
[[ $zone =~ ^[A-Za-z0-9_+/-]+$ && -f /usr/share/zoneinfo/$zone ]] || fail 'Múi giờ không hợp lệ.'
pub=$(ask 'Khóa SSH công khai (.pub)' "$home/.ssh/id_ed25519.pub")
[[ $pub == /*.pub && -f $pub ]] || fail 'Cần đường dẫn tuyệt đối tới file .pub.'
key=$(runuser -u "$user" -- cat -- "$pub")
[[ $key != *$'\n'* && $key =~ ^(ssh-|ecdsa-|sk-) ]] || fail 'Cần đúng một khóa công khai OpenSSH.'
ssh-keygen -lf - <<<"$key" || fail 'Khóa SSH không hợp lệ.'
ssid=$(ask 'Tên Wi-Fi (Enter để chỉ dùng LAN DHCP)')
addr=dhcp
if [[ -n $ssid ]]; then
    (( ${#ssid} <= 32 )) || fail 'SSID tối đa 32 byte.'
    country=$(ask 'Mã quốc gia Wi-Fi' VN)
    [[ $country =~ ^[A-Z]{2}$ ]] || fail 'Mã quốc gia cần 2 chữ cái in hoa.'
    IFS= read -rs -p 'Mật khẩu Wi-Fi WPA2: ' wifi; echo
    (( ${#wifi} >= 8 && ${#wifi} <= 63 )) || fail 'Mật khẩu WPA2 cần 8–63 byte.'
    addr=$(ask 'IPv4 Wi-Fi: dhcp hoặc IP/prefix (ví dụ 192.168.80.137/24)' dhcp)
    if [[ $addr != dhcp ]]; then
        gateway=$(ask 'Gateway IPv4 (ví dụ 192.168.80.1)')
        dns=$(ask 'DNS IPv4' "$gateway")
        python3 - "$addr" "$gateway" "$dns" <<'PY'
import ipaddress as ip, sys
try:
    host = ip.IPv4Interface(sys.argv[1])
    gw, dns = map(ip.IPv4Address, sys.argv[2:])
    net = host.network
    if (str(host) != sys.argv[1] or gw not in net or gw == host.ip or
        any(a in (net.network_address, net.broadcast_address) or a.is_multicast or a.is_unspecified for a in (host.ip, gw))
        or dns.is_unspecified or dns.is_multicast):
        raise ValueError
except ValueError:
    sys.exit('IPv4/prefix, gateway hoặc DNS không hợp lệ. Gateway phải cùng mạng và khác IP của Pi.')
PY
    fi
fi
while :; do
    IFS= read -rs -p 'Mật khẩu root cho màn hình Pi (ít nhất 12 ký tự): ' password; echo
    IFS= read -rs -p 'Nhập lại mật khẩu root: ' repeat; echo
    if [[ $password == "$repeat" && ${#password} -ge 12 && $password =~ [^[:space:]] ]]; then break; fi
    echo 'Mật khẩu quá ngắn, chỉ chứa khoảng trắng hoặc chưa khớp. Nhập lại.'
done
root_hash=$(openssl passwd -6 -stdin <<<"$password")
unset password repeat

work=$(mktemp -d /var/tmp/alpine-build.XXXXXXXX)
stage=$work/root
target=$work/target
binfmt=/proc/sys/fs/binfmt_misc
registration=
loop=
cleanup() {
    local rc=$?
    trap - EXIT
    set +e
    cd /
    if [[ -n $registration && -e $registration ]]; then echo -1 > "$registration"; fi
    for path in "$target/boot" "$target" "$stage/boot" "$stage/proc" "$stage/dev"; do
        if mountpoint -q "$path"; then umount -R "$path" || rc=1; fi
    done
    if [[ -n $loop ]]; then losetup -d "$loop" || rc=1; fi
    if findmnt -rn -o TARGET | grep -F "$work/" >/dev/null; then
        echo "Còn điểm mount trong $work, không xóa thư mục này." >&2; rc=1
    else
        rm -rf --one-file-system -- "$work"
    fi
    if (( rc )); then echo 'Cài đặt chưa hoàn tất. Không khởi động từ thẻ này khi chưa kiểm tra.' >&2; fi
    exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP
mkdir "$stage" "$target"
cd "$work"
arm() { chroot "$stage" /usr/bin/env -i HOME=/root PATH=/usr/sbin:/usr/bin:/sbin:/bin LANG=C "$@"; }

echo 'Đang chuẩn bị Alpine 3.25 ARM64 trước khi ghi thẻ...'
base=https://dl-cdn.alpinelinux.org/alpine/v3.25/releases/aarch64
archive=alpine-minirootfs-3.25.0-aarch64.tar.gz
curl -fsSLO "$base/$archive"
curl -fsSLO "$base/$archive.sha256"
sha256sum -c "$archive.sha256"
tar -xzf "$archive" -C "$stage"
if [[ $(uname -m) != aarch64 ]] && ! arm /bin/true 2>/dev/null; then
    [[ -w $binfmt/register && $(cat "$binfmt/status") == enabled ]] || fail 'Hãy bật binfmt_misc trên Ubuntu.'
    if command -v qemu-aarch64-static >/dev/null; then
        emulator=$(command -v qemu-aarch64-static)
    else
        echo 'Tải QEMU tạm thời bằng APT, không cài gói lên máy chính.'
        apt-get download qemu-user
        dpkg-deb --fsys-tarfile qemu-user_*.deb | tar -xf - ./usr/bin/qemu-aarch64
        emulator=$work/usr/bin/qemu-aarch64
    fi
    magic='\x7fELF\x02\x01\x01\x00\x00\x00\x00\x00\x00\x00\x00\x00\x02\x00\xb7\x00'
    mask='\xff\xff\xff\xff\xff\xff\xff\x00\xff\xff\xff\xff\xff\xff\xff\xff\xfe\xff\xff\xff'
    registration=$binfmt/alpine-pi5-$$
    printf '%s\n' ":${registration##*/}:M::$magic:$mask:$emulator:F" > "$binfmt/register"
fi
[[ $(arm uname -m) == aarch64 ]] || fail 'Không chạy được Alpine ARM64. Hãy cài qemu-user và qemu-user-binfmt.'
mount -t proc -o nosuid,nodev,noexec proc "$stage/proc"
mount -t tmpfs -o nosuid,mode=755 tmpfs "$stage/dev"
for dev in null zero random urandom tty; do
    touch "$stage/dev/$dev"
    mount --bind "/dev/$dev" "$stage/dev/$dev"
done
ln -s /proc/self/fd "$stage/dev/fd"
# Trên ext4, gói bootloader có thể tạo liên kết /boot/boot -> . không dùng được trên FAT.
mkdir -p "$stage/boot"
mkfs.vfat -C -F 32 -n PIBOOT "$work/boot.fat" 524288
mount -o loop,umask=0077 "$work/boot.fat" "$stage/boot"
cp -L /etc/resolv.conf "$stage/etc/resolv.conf"
arm sh -e <<'ALPINE'
apk update
apk upgrade
mkdir -p /etc/mkinitfs
echo 'features="base mmc scsi usb phy ext4"' > /etc/mkinitfs/mkinitfs.conf
apk add --quiet alpine-base linux-rpi raspberrypi-bootloader linux-firmware-brcm \
    raspberrypi-firmware-nonfree-brcmfmac-conf mkinitfs openssh wpa_supplicant \
    wireless-regdb iw ifupdown-ng chrony tzdata dosfstools e2fsprogs ca-certificates
printf 'PermitRootLogin prohibit-password\nPasswordAuthentication no\nKbdInteractiveAuthentication no\n' > /etc/ssh/sshd_config.d/10-key-only.conf
ssh-keygen -A
for svc in devfs dmesg mdev hwdrivers; do rc-update -q add "$svc" sysinit; done
for svc in modules sysctl hostname bootmisc syslog swclock seedrng networking; do rc-update -q add "$svc" boot; done
for svc in sshd chronyd crond; do rc-update -q add "$svc" default; done
for svc in mount-ro killprocs savecache; do rc-update -q add "$svc" shutdown; done
ALPINE
etc=$stage/etc
printf 'root:%s\n' "$root_hash" | arm chpasswd -e
unset root_hash
install -d -m 700 "$stage/root/.ssh"
(umask 077; printf '%s\n' "$key" > "$stage/root/.ssh/authorized_keys")
echo "$hostname_pi" > "$etc/hostname"
printf '127.0.0.1 localhost localhost.localdomain\n127.0.1.1 %s\n::1 localhost localhost.localdomain\n' "$hostname_pi" > "$etc/hosts"
[[ -f $stage/usr/share/zoneinfo/$zone ]] || fail 'Múi giờ không có trong Alpine.'
ln -sfn "/usr/share/zoneinfo/$zone" "$etc/localtime"
echo "$zone" > "$etc/timezone"
: > "$etc/resolv.conf"
interfaces=$etc/network/interfaces
printf 'auto lo\niface lo inet loopback\n\nauto eth0\niface eth0 inet dhcp\n' > "$interfaces"
if [[ -n $ssid ]]; then
    # Dùng SSID dạng hex để dấu cách, dấu nháy và dấu gạch ngược không làm hỏng cấu hình.
    psk=$(arm wpa_passphrase "$ssid" <<<"$wifi" | sed -n 's/^[[:space:]]*psk=//p')
    unset wifi
    [[ $psk =~ ^[a-f0-9]{64}$ ]] || fail 'Không tạo được khóa Wi-Fi.'
    ssid_hex=$(printf %s "$ssid" | od -An -v -tx1 | tr -d ' \n')
    (umask 077; printf 'country=%s\nctrl_interface=/run/wpa_supplicant\nnetwork={\n    ssid=%s\n    psk=%s\n}\n' "$country" "$ssid_hex" "$psk" > "$etc/wpa_supplicant/wpa_supplicant.conf")
    unset psk
    arm rc-update -q add wpa_supplicant boot
    printf '\nauto wlan0\n' >> "$interfaces"
    if [[ $addr == dhcp ]]; then
        echo 'iface wlan0 inet dhcp' >> "$interfaces"
    else
        printf 'iface wlan0 inet static\n    address %s\n    gateway %s\n    metric 600\n' "$addr" "$gateway" >> "$interfaces"
        echo "nameserver $dns" > "$etc/resolv.conf"
    fi
    arm ifquery wlan0 >/dev/null
fi
arm ifquery eth0 >/dev/null
arm sshd -t -e
for file in vmlinuz-rpi initramfs-rpi bcm2712-rpi-5-b.dtb config.txt; do
    [[ -s $stage/boot/$file ]] || fail "Thiếu /boot/$file."
done
umount -R "$stage/dev"
umount "$stage/proc"

if (( image )); then
    truncate -s 4G "$work/alpine.img"
    loop=$(losetup --find --show --partscan "$work/alpine.img")
    disk=$loop; part=${disk}p
else
    check_disk
    lsblk -o PATH,SIZE,MODEL,SERIAL,TRAN,FSTYPE,LABEL,MOUNTPOINTS "$disk"
    echo "CẢNH BÁO: Xóa toàn bộ dữ liệu trên $disk. Máy mới: $hostname_pi."
    confirm=$(ask "Nhập chính xác XOA $disk để tiếp tục, Enter để hủy")
    [[ $confirm == "XOA $disk" ]] || fail 'Đã hủy, chưa ghi ổ đích.'
    check_disk
fi
printf 'label: dos\nstart=2048, size=512MiB, type=c, bootable\ntype=83\n' | sfdisk --lock=yes --wipe always --wipe-partitions always "$disk"
udevadm settle
if (( ! image )); then check_disk; fi
boot=${part}1; system=${part}2
for node in "$boot" "$system"; do
    [[ -b $node && $(lsblk -dnro PKNAME "$node") == "${disk##*/}" ]] || fail "Sai phân vùng: $node."
done
mkfs.vfat -F 32 -n PIBOOT "$boot"
mkfs.ext4 -q -m 1 -L alpine-sd -E nodiscard "$system"
boot_uuid=$(blkid -s UUID -o value "$boot")
root_uuid=$(blkid -s UUID -o value "$system")
[[ -n $boot_uuid && -n $root_uuid ]] || fail 'Không đọc được UUID.'
cat > "$etc/fstab" <<EOF
UUID=$root_uuid / ext4 defaults,noatime 0 1
UUID=$boot_uuid /boot vfat defaults,umask=0077 0 2
tmpfs /tmp tmpfs nosuid,nodev,mode=1777 0 0
EOF
echo "root=UUID=$root_uuid rootfstype=ext4 modules=mmc_block,ext4 rootwait console=tty1" > "$stage/boot/cmdline.txt"
mount -o noatime "$system" "$target"
cp -ax "$stage/." "$target/"
mount -o umask=0077 "$boot" "$target/boot"
cp -r "$stage/boot/." "$target/boot/"
sync -f "$target/boot"
sync -f "$target"
umount "$target/boot"
umount "$target"
fsck.vfat -n "$boot"
e2fsck -fn "$system"

if (( image )); then
    losetup -d "$loop"; loop=
    out=$(mktemp -d /var/tmp/alpine-pi5.XXXXXXXX)
    mv "$work/alpine.img" "$out/alpine.img"
    chmod 600 "$out/alpine.img"
    chown -R "$user:" "$out"
    echo "Ảnh 4 GiB: $out/alpine.img (chứa thông tin đăng nhập, không chia sẻ)."
else
    echo "Đã cài và unmount $disk."
fi
pin=$(runuser -u "$user" -- mktemp "$home/$hostname_pi.XXXXXXXX.known_hosts")
awk -v host="$hostname_pi" '{print host, $1, $2}' "$etc/ssh/ssh_host_ed25519_key.pub" | runuser -u "$user" -- tee "$pin" >/dev/null
if [[ $addr == dhcp ]]; then
    dest='<IP-của-Pi>'
    echo "Tìm IP của $hostname_pi trong danh sách DHCP trên router."
else
    dest=${addr%/*}
fi
printf 'Giữ lại file %s. Lệnh SSH sau khi Pi khởi động:\n' "$pin"
printf 'ssh -o HostKeyAlias=%s -o UserKnownHostsFile=%q -o StrictHostKeyChecking=yes -i %q root@%s\n' "$hostname_pi" "$pin" "${pub%.pub}" "$dest"
PI5_INSTALL
)" alpine-pi5 "$@"
)
```

### Khởi động và kết nối SSH

Chế độ `image` chỉ tạo ảnh, chưa ghi thẻ. Dùng **Use custom** trong Raspberry Pi Imager để chọn `alpine.img`, kiểm tra ổ đích rồi ghi. Chế độ `disk` đã ghi và tháo mount ổ sau khi kiểm tra thành công.

Gắn thẻ vào Pi 5 và bật nguồn. Nếu dùng DHCP, tìm IP trong router. Dùng lệnh SSH được in ở cuối quá trình cài, thay `<IP-của-Pi>` bằng địa chỉ thực. Giữ lại tệp `known_hosts` được tạo để kiểm tra danh tính máy.

> Không chia sẻ ảnh đã tạo: ảnh chứa khóa máy chủ SSH và có thể chứa cấu hình Wi-Fi. Nếu kiểm tra hệ thống tệp thất bại, không khởi động từ ổ đó.

## Cách B · Chuẩn bị QEMU cho Pi 4

Đây là cấu hình `raspi4b`, không phải giả lập Pi 5. Cài QEMU và kiểm tra xem phiên bản đang dùng có hỗ trợ máy này không:

```shell
sudo apt update && sudo apt install -y qemu-system-arm
qemu-system-aarch64 -machine help | grep raspi4b
```

Nếu không thấy `raspi4b`, cần bản QEMU hỗ trợ máy này. Chuẩn bị bộ [Alpine Raspberry Pi aarch64](https://alpinelinux.org/downloads/) đã giải nén trong `/desktop/qemu/alpine-rpi-3.25.0-aarch64/` và ảnh cài raw có thể khởi động tại `/desktop/qemu/alpine-rpi-3.25.0-aarch64.img`. Không đổi đuôi `.tar.gz` thành `.img`. Nếu dùng thư mục khác, sửa `BASE_DIR` trong cả hai khối.

### Mở trình cài bằng QEMU

Tháo mount USB trên Ubuntu trước khi chạy. Ảnh cài được gắn chỉ đọc, nhưng QEMU được phép ghi trực tiếp lên USB. Trong Alpine, kiểm tra tên ổ bằng `lsblk` hoặc `cat /proc/partitions` trước khi dùng `setup-alpine`. Chọn ổ USB đích và chế độ `sys`, không chọn ổ chứa bộ cài.

```shell
(
set -euo pipefail

BASE_DIR="/desktop/qemu"
ALPINE_DIR="${BASE_DIR}/alpine-rpi-3.25.0-aarch64"
KERNEL="${ALPINE_DIR}/boot/vmlinuz-rpi"
INITRD="${ALPINE_DIR}/boot/initramfs-rpi"
DTB="${ALPINE_DIR}/bcm2711-rpi-cm4s.dtb"
INSTALL_IMG="${BASE_DIR}/alpine-rpi-3.25.0-aarch64.img"

read -r -p "Đường dẫn cả ổ USB đã tháo mount: " USB_DEV
[[ $USB_DEV == /dev/* && $(lsblk -dnro TYPE "$USB_DEV") == disk ]] || exit 1
SSH_PORT="${SSH_PORT:-10022}"

if ! command -v qemu-system-aarch64 >/dev/null 2>&1; then
  echo "Lỗi: chưa cài qemu-system-aarch64. Hãy cài bằng:" >&2
  echo "  sudo apt update && sudo apt install -y qemu-system-arm" >&2
  exit 1
fi

for f in "$KERNEL" "$INITRD" "$DTB" "$INSTALL_IMG"; do
  if [[ ! -f "$f" ]]; then
    echo "Lỗi: không tìm thấy file: $f" >&2
    exit 1
  fi
done

if [[ ! -b "$USB_DEV" ]]; then
  echo "Lỗi: không tìm thấy block device USB: $USB_DEV" >&2
  exit 1
fi

mounts=$(lsblk -nrpo MOUNTPOINTS "$USB_DEV")
[[ -z ${mounts//[[:space:]]/} ]] || { echo "Ổ đang được sử dụng"; exit 1; }
lsblk -o PATH,SIZE,MODEL,SERIAL "$USB_DEV"
read -r -p "Nhập lại đường dẫn ổ để cho phép ghi: " confirm
[[ $confirm == "$USB_DEV" ]] || exit 1

exec sudo qemu-system-aarch64 \
  -M raspi4b \
  -kernel "$KERNEL" \
  -initrd "$INITRD" \
  -dtb "$DTB" \
  -append "console=ttyAMA0,115200 modules=loop,squashfs,sd-mod,usb-storage,dwc2" \
  -drive "id=installimg,file=${INSTALL_IMG},format=raw,if=none,readonly=on" \
  -device usb-storage,drive=installimg \
  -drive "id=usbdisk,file=${USB_DEV},format=raw,if=none,cache=none,aio=native" \
  -device usb-storage,drive=usbdisk \
  -netdev "user,id=net0,hostfwd=tcp:127.0.0.1:${SSH_PORT}-:22" \
  -device usb-net,netdev=net0 \
  -nographic
)
```

Sau khi cài xong, chạy `poweroff` trong máy ảo và chờ QEMU thoát trước khi mở lại USB.

### Khởi động USB đã cài

Lần này chỉ gắn USB, không gắn ảnh cài. `ROOT_PART` mặc định là `/dev/sda2` **bên trong máy ảo**, không phải đường dẫn ổ trên Ubuntu. Nếu root nằm ở phân vùng khác, sửa giá trị này trước khi chạy.

```shell
(
set -euo pipefail

BASE_DIR="/desktop/qemu"
ALPINE_DIR="${BASE_DIR}/alpine-rpi-3.25.0-aarch64"
KERNEL="${ALPINE_DIR}/boot/vmlinuz-rpi"
INITRD="${ALPINE_DIR}/boot/initramfs-rpi"
DTB="${ALPINE_DIR}/bcm2711-rpi-cm4s.dtb"

read -r -p "Đường dẫn cả ổ USB đã tháo mount: " USB_DEV
[[ $USB_DEV == /dev/* && $(lsblk -dnro TYPE "$USB_DEV") == disk ]] || exit 1
SSH_PORT="${SSH_PORT:-10022}"
ROOT_PART="${ROOT_PART:-/dev/sda2}"

if ! command -v qemu-system-aarch64 >/dev/null 2>&1; then
  echo "Lỗi: chưa cài qemu-system-aarch64. Hãy cài bằng:" >&2
  echo "  sudo apt update && sudo apt install -y qemu-system-arm" >&2
  exit 1
fi

for f in "$KERNEL" "$INITRD" "$DTB"; do
  if [[ ! -f "$f" ]]; then
    echo "Lỗi: không tìm thấy file: $f" >&2
    exit 1
  fi
done

if [[ ! -b "$USB_DEV" ]]; then
  echo "Lỗi: không tìm thấy block device USB: $USB_DEV" >&2
  exit 1
fi

mounts=$(lsblk -nrpo MOUNTPOINTS "$USB_DEV")
[[ -z ${mounts//[[:space:]]/} ]] || { echo "Ổ đang được sử dụng"; exit 1; }
lsblk -o PATH,SIZE,MODEL,SERIAL "$USB_DEV"
read -r -p "Nhập lại đường dẫn ổ để cho phép ghi: " confirm
[[ $confirm == "$USB_DEV" ]] || exit 1

exec sudo qemu-system-aarch64 \
  -M raspi4b \
  -kernel "$KERNEL" \
  -initrd "$INITRD" \
  -dtb "$DTB" \
  -append "root=${ROOT_PART} rootwait rw modules=sd-mod,usb-storage,dwc2,ext4 console=ttyAMA0,115200" \
  -drive "id=usbdisk,file=${USB_DEV},format=raw,if=none,cache=none,aio=native" \
  -device usb-storage,drive=usbdisk \
  -netdev "user,id=net0,hostfwd=tcp:127.0.0.1:${SSH_PORT}-:22" \
  -device usb-net,netdev=net0 \
  -nographic
)
```

Khi dịch vụ SSH trong Alpine đã chạy, mở terminal thứ hai trên Ubuntu. Cổng chuyển tiếp chỉ lắng nghe trên localhost:

```shell
read -r -p 'Tài khoản Alpine: ' alpine_user
ssh -p "${SSH_PORT:-10022}" "$alpine_user@127.0.0.1"
```

## Thiết lập Bash trong Alpine

Chạy **trên Alpine**, bằng đúng tài khoản cần đổi shell. Sao lưu `.bashrc` và `.bash_profile` nếu đã tùy chỉnh. Khối này dùng quyền root, `sudo` hoặc `doas` để cài gói, sau đó tải [Oh My Bash](https://github.com/ohmybash/oh-my-bash) và biên dịch [ble.sh](https://github.com/akinomyoga/ble.sh). Kiểm tra nguồn cài trước khi cấp quyền. Thư mục `~/.ble.sh` đã có sẽ được dùng lại.

```shell
(
set -eu
# Tự động chọn quyền root / sudo / doas
if [ "$(id -u)" -eq 0 ]; then
  SUDO=""
elif command -v sudo >/dev/null 2>&1; then
  SUDO="sudo"
elif command -v doas >/dev/null 2>&1; then
  SUDO="doas"
else
  echo "Lỗi: Hãy chạy bằng root hoặc cài đặt sudo/doas trước." >&2
  exit 1
fi

# Cài các gói cần thiết trên Alpine (dùng apk thay cho apt)
$SUDO apk update
$SUDO apk add --no-cache bash shadow gawk make git curl ncurses coreutils ca-certificates

# Cài Oh My Bash (thêm --unattended để không bị dừng vào shell mới giữa chừng)
if [ ! -d "$HOME/.oh-my-bash" ]; then
  installer=$(curl -fsSL https://raw.githubusercontent.com/ohmybash/oh-my-bash/master/tools/install.sh)
  bash -c "$installer" -- --unattended
else
  echo "Oh My Bash đã tồn tại ở ~/.oh-my-bash, bỏ qua."
fi

# Cài và build ble.sh
if [ ! -d "$HOME/.ble.sh" ]; then
git clone --recursive --depth 1 --shallow-submodules https://github.com/akinomyoga/ble.sh.git "$HOME/.ble.sh"
fi
make -C "$HOME/.ble.sh"

# Nạp ble.sh trong ~/.bashrc (chỉ chạy ở interactive shell)
touch "$HOME/.bashrc"
if grep -Fq ".ble.sh/out/ble.sh" "$HOME/.bashrc"; then
  echo "--------------------------------------------------------------"
  echo "Exists ~/.ble.sh/out/ble.sh ==> ~/.bashrc"
  echo "--------------------------------------------------------------"
else
  echo '[[ $- == *i* ]] && source ~/.ble.sh/out/ble.sh' >> "$HOME/.bashrc"
fi

# Đảm bảo login shell (SSH / console) trên Alpine tự nạp ~/.bashrc
touch "$HOME/.bash_profile"
if ! grep -Fq ".bashrc" "$HOME/.bash_profile"; then
  printf '%s\n' '[ -f ~/.bashrc ] && . ~/.bashrc' >> "$HOME/.bash_profile"
fi

# Đổi shell mặc định của user hiện tại từ /bin/ash sang /bin/bash
CURRENT_USER="${USER:-$(id -un)}"
$SUDO chsh -s /bin/bash "$CURRENT_USER"

echo "Hoàn tất! Hãy mở lại terminal hoặc chạy: exec bash -l"
)
```

Mở phiên đăng nhập mới hoặc chuyển ngay sang Bash:

```shell
exec bash -l
```

Kiểm tra phiên bản Bash và cấu hình đăng nhập:

```shell
printf 'Bash: %s\n' "$BASH_VERSION"
grep '^'"$(id -un)"':' /etc/passwd
```

## Quản lý Wi-Fi trên Pi

Dùng phần này để xem, thêm, xóa hoặc chuyển mạng trên **Pi đang chạy Alpine**. Đăng nhập bằng `root` trên Pi, không chạy trên Ubuntu. Máy ảo ở cách B chỉ có card mạng USB ảo, không có `wlan0` để quét Wi-Fi.

Nếu đã nhập tên Wi-Fi ở cách A, Pi đã có cấu hình cho `wlan0`. Nếu lúc cài chỉ chọn Ethernet, bạn cần thiết lập `wlan0` và dịch vụ `wpa_supplicant` trước. Menu cần tệp `/etc/wpa_supplicant/wpa_supplicant.conf` có sẵn. **Chức năng chuyển mạng chỉ dùng với DHCP qua `udhcpc`**, không dùng với IP tĩnh.

### Kiểm tra trước khi quét

Chạy bằng **sh hoặc Bash**. Nếu thiếu công cụ, dùng `apk add --no-cache bash wpa_supplicant 'cmd:flock'` khi Pi có Internet. Không cần cài Oh My Bash hay đổi shell đăng nhập.

```shell
(
  set -e
  for tool in bash wpa_cli wpa_passphrase flock; do
    command -v "$tool" || { echo "Thiếu $tool"; exit 1; }
  done
  ip link show wlan0
  rc-service wpa_supplicant status
  wpa_cli -i wlan0 ping
)
```

Kiểm tra xem dịch vụ đã chạy và dòng cuối có phải `PONG` không. Nếu không, kiểm tra tên card mạng và `ctrl_interface` trong cấu hình trước khi quét. Không đăng nội dung tệp cấu hình lên mạng vì tệp chứa khóa Wi-Fi.

### Xem, thêm, xóa hoặc chuyển mạng

> **Có thể mất kết nối SSH:** chuẩn bị màn hình và bàn phím hoặc kết nối qua Ethernet trước khi xóa, chuyển mạng hay nạp lại cấu hình. Nhấn Enter ở câu hỏi nạp lại chỉ hoãn áp dụng, **không hoàn tác** thay đổi đã ghi. Chọn **4** sẽ nạp cả các thay đổi đang chờ sau khi bạn xác nhận.

Dán cả khối vào terminal **sh hoặc Bash**. Thay vì lưu `wifi.sh`, khối này mở một tiến trình Bash riêng để giữ các câu hỏi tương tác, tự nhả khóa khi thoát và không đổi tùy chọn của shell hiện tại. Mỗi lần chạy chỉ thực hiện một thao tác.

- **2 · Xem** trước để biết các mạng đã lưu trong tệp, kể cả thay đổi chưa nạp. Đây không phải danh sách mạng đang phát sóng.
- **1 · Thêm**: chờ khoảng 4 giây, chọn số của mạng WPA/WPA2-Personal có tên rồi nhập mật khẩu 8–63 byte. Mật khẩu không hiện khi gõ. Menu bỏ qua mạng ẩn, không thêm trùng tên và chưa kiểm tra được mật khẩu tại bước lưu.
- **3 · Xóa**: chọn số trong danh sách đã lưu, kiểm tra lại tên rồi nhập `y` để xác nhận. Muốn đổi mật khẩu, xóa mục cũ, **chưa nạp lại**, sau đó chạy lại menu để thêm mạng với mật khẩu mới.
- **4 · Chuyển mạng**: xem tên mạng hiện tại, chọn số của mạng đã lưu rồi nhập `y`. Nếu mạng chưa có trong danh sách, dùng **1** trước rồi mở lại menu. Pi cần tiến trình `udhcpc` đang chạy với tệp PID `/var/run/udhcpc.wlan0.pid`.
- **0** hoặc **Enter** ở menu để thoát. Khi đang chọn số mạng, nhấn **Enter** để hủy.

```shell
bash -c "$(cat <<'WIFI_MENU'
set +x
set -euo pipefail
umask 077
conf=/etc/wpa_supplicant/wpa_supplicant.conf
iface=wlan0
wifi() { wpa_cli -i "$iface" "$@"; }
fail() { echo "$*" >&2; exit 1; }
(( EUID == 0 )) || fail 'Cần chạy bằng root.'
[[ -f $conf && ! -L $conf ]] || fail "Không tìm thấy file cấu hình thông thường: $conf"
exec 9>"$conf.lock"
flock -n 9 || fail 'Đang có phiên quản lý WiFi khác.'
original=$(sha256sum "$conf")

# Đọc cả những mạng đã lưu nhưng chưa nạp vào wpa_supplicant.
names=() starts=() ends=()
line_no=0 start=0
block_re='^[[:space:]]*network[[:space:]]*=[[:space:]]*\{[[:space:]]*(#.*)?$'
ssid_re='^[[:space:]]*ssid[[:space:]]*=[[:space:]]*(P?".*"|[0-9a-fA-F]+)[[:space:]]*(#.*)?$'
end_re='^[[:space:]]*\}[[:space:]]*(#.*)?$'
while IFS= read -r line || [[ -n $line ]]; do
    ((++line_no))
    if [[ $line =~ $block_re ]]; then
        (( start == 0 )) || fail 'Khối network không hợp lệ.'
        start=$line_no
        name=''
    elif (( start )) && [[ $line =~ $ssid_re ]]; then
        raw=${BASH_REMATCH[1]}
        case $raw in
            \"*) name=${raw:1:-1} ;;
            P\"*) printf -v name '%b' "${raw:2:-1}" ;;
            *)
                (( ${#raw} % 2 == 0 )) || fail "SSID hex lỗi ở dòng $line_no."
                for ((i=0; i<${#raw}; i+=2)); do
                    printf -v byte '%b' "\\x${raw:i:2}"
                    name+=$byte
                done ;;
        esac
    elif (( start )) && [[ $line =~ $end_re ]]; then
        names+=("$name") starts+=("$start") ends+=("$line_no")
        start=0
    fi
done < "$conf"
(( start == 0 )) || fail 'Khối network chưa đóng.'

show_saved() {
    ((${#names[@]})) || { echo 'Chưa có WiFi đã lưu.'; exit 0; }
    echo 'WiFi đã lưu trong cấu hình:'
    for i in "${!names[@]}"; do
        printf '%2d) %s\n' "$((i+1))" "${names[i]:-<không có tên>}" | tr -d '\000-\011\013-\037\177'
    done
}
choose() {
    read -rp 'Chọn số WiFi (Enter để hủy): ' choice || exit 0
    [[ -n $choice ]] || exit 0
    [[ $choice =~ ^[1-9][0-9]{0,4}$ ]] && ((choice <= $1)) || fail 'Số không hợp lệ.'
    index=$((choice-1))
}
new_config() {
    tmp=$(mktemp "$conf.XXXXXX")
    trap 'rm -f "$tmp"' EXIT
}
add_wifi() {
    echo "Đang quét WiFi trên $iface…"
    case $(wifi scan) in
        OK|FAIL-BUSY) ;;
        *) fail 'Không thể quét. Kiểm tra wpa_supplicant.' ;;
    esac
    sleep 4
    results=$(wifi scan_results)
    scanned=()
    while IFS=$'\t' read -r bssid freq signal flags name; do
        [[ $flags == *-PSK-* && -n $name && $name != *'\x00'* ]] || continue
        for old in "${scanned[@]}"; do
            [[ $old != "$name" ]] || continue 2
        done
        scanned+=("$name")
        printf '%2d) %-32s %s dBm\n' "${#scanned[@]}" "$name" "$signal"
    done <<< "$results"
    ((${#scanned[@]})) || fail 'Không tìm thấy WiFi WPA/WPA2-Personal có tên.'
    choose "${#scanned[@]}"
    name=${scanned[index]}
    printf -v ssid '%b' "${name//\\\"/\"}"
    for existing in "${names[@]}"; do
        [[ $existing != "$ssid" ]] || fail 'WiFi này đã được lưu. Không thêm trùng.'
    done
    hex=$(printf %s "$ssid" | od -An -tx1 -v | tr -d ' \n')
    IFS= read -rsp 'Mật khẩu WiFi: ' password || exit 1
    echo
    key=$(printf '%s\n' "$password" | wpa_passphrase "$ssid" | sed -n 's/^[[:space:]]*psk=//p') || fail 'Mật khẩu phải dài 8–63 byte.'
    unset password
    [[ $key =~ ^[0-9a-f]{64}$ ]] || fail 'Không tạo được khóa WiFi.'
    new_config
    cat "$conf" > "$tmp"
    if [[ -n $(tail -c 1 "$tmp") ]]; then printf '\n' >> "$tmp"; fi
    printf 'network={\n    ssid=%s\n    psk=%s\n}\n' "$hex" "$key" >> "$tmp"
    message='Đã thêm WiFi. Chưa xác minh mật khẩu.'
}
delete_wifi() {
    show_saved
    choose "${#names[@]}"
    echo 'Xóa mạng đang dùng có thể làm mất SSH khi nạp lại hoặc khởi động lại.'
    read -rp "Xóa WiFi số $choice khỏi cấu hình [y/N]? " confirm || exit 0
    [[ $confirm == [yY] ]] || { echo 'Đã hủy.'; exit 0; }
    new_config
    sed "${starts[index]},${ends[index]}d" "$conf" > "$tmp"
    message='Đã xóa WiFi khỏi cấu hình.'
}

try_wifi() {
    local n=$1 id=${ids[$1]} status ip tick
    echo "Đang thử WiFi số $((n+1))…"
    [[ $(wifi select_network "$id") == OK ]] || return 1
    for ((tick=0; tick<20; tick++)); do
        sleep 1
        status=$(wifi status) || continue
        grep -qx "id=$id" <<< "$status" && grep -qx 'wpa_state=COMPLETED' <<< "$status" && break
    done
    ((tick < 20)) || return 1
    # Trả địa chỉ cũ trước khi xin IP trên mạng mới.
    kill -USR2 "$dhcp" || return 1
    sleep 1
    kill -USR1 "$dhcp" || return 1
    for ((tick=0; tick<20; tick++)); do
        sleep 1
        status=$(wifi status) || continue
        grep -qx "id=$id" <<< "$status" && grep -qx 'wpa_state=COMPLETED' <<< "$status" || continue
        ip=$(sed -n 's/^ip_address=//p' <<< "$status")
        if [[ $ip == *.* && $ip != 169.254.* && $ip != 0.0.0.0 ]]; then
            echo "Đã kết nối WiFi số $((n+1)), IP: $ip"
            return 0
        fi
    done
    return 1
}

switch_worker() {
    local list id encoded rest decoded n previous=-1
    local -a ids=()
    [[ $(wifi reconfigure) == OK ]] || fail 'Không thể nạp cấu hình.'
    list=$(wifi list_networks)
    while IFS=$'\t' read -r id encoded rest; do
        [[ $id =~ ^[0-9]+$ ]] || continue
        n=${#ids[@]}
        printf -v decoded '%b' "${encoded//\\\"/\"}"
        [[ $decoded == "${names[n]-}" && -n $decoded ]] || fail 'Danh sách mạng không khớp cấu hình.'
        ids+=("$id")
        [[ $encoded != "$current" ]] || previous=$n
    done <<< "$list"
    ((${#ids[@]} == ${#names[@]})) || fail 'Không nạp được đủ mạng.'
    local -a order=("$index")
    if ((previous >= 0 && previous != index)); then order+=("$previous"); fi
    for n in "${!ids[@]}"; do
        ((n == index || n == previous)) || order+=("$n")
    done
    local connected=0
    for n in "${order[@]}"; do
        if try_wifi "$n"; then connected=1; break; fi
    done
    [[ $(wifi enable_network all) == OK ]] || fail 'Không bật lại được chế độ tự động.'
    ((connected)) || fail 'Chưa kết nối được. Đã trả về chế độ tự động.'
}

switch_wifi() {
    show_saved
    current=$(wifi status | sed -n 's/^ssid=//p')
    printf 'Đang kết nối: %s\n' "${current:-Không có}"
    choose "${#names[@]}"
    local dhcp log=/var/log/wifi-switch.log
    dhcp=$(cat "/var/run/udhcpc.$iface.pid") || fail 'Cần udhcpc trên wlan0.'
    [[ $dhcp =~ ^[1-9][0-9]*$ && $(cat "/proc/$dhcp/comm") == udhcpc ]] || fail 'Không tìm thấy udhcpc.'
    read -rp 'Đổi mạng có thể ngắt SSH. Tiếp tục [y/N]? ' confirm || exit 0
    [[ $confirm == [yY] ]] || exit 0
    echo "Đang đổi mạng. Xem kết quả tại $log"
    # Giữ khóa và tiếp tục thử mạng nếu phiên SSH bị ngắt.
    trap '' HUP
    switch_worker </dev/null >"$log" 2>&1 &
    wait "$!" || { cat "$log"; exit 1; }
    cat "$log"
}

printf '%s\n' '1) Quét và thêm WiFi' '2) Xem WiFi đã lưu' '3) Xóa WiFi đã lưu' '4) Chuyển WiFi đã lưu' '0) Thoát'
read -rp 'Chọn chức năng: ' action || exit 0
case $action in
    1) add_wifi ;;
    2) show_saved; exit 0 ;;
    3) delete_wifi ;;
    4) switch_wifi; exit 0 ;;
    0|'') exit 0 ;;
    *) fail 'Lựa chọn không hợp lệ.' ;;
esac
[[ $(sha256sum "$conf") == "$original" ]] || fail 'Cấu hình vừa thay đổi. Hãy chạy lại.'
mv "$tmp" "$conf"
echo "$message"
read -rp 'Nạp lại ngay? Có thể mất SSH qua WiFi [y/N]: ' reload || exit 0
if [[ $reload == [yY] ]]; then
    [[ $(wifi reconfigure) == OK ]] || fail 'Đã lưu nhưng không thể nạp lại cấu hình.'
    echo 'Đã nạp lại cấu hình.'
else
    echo 'Thay đổi sẽ có hiệu lực khi nạp lại cấu hình hoặc khởi động lại.'
fi
WIFI_MENU
)" wifi
```

### Theo dõi chuyển mạng và tìm lại Pi

Sau khi bạn xác nhận **4**, Bash nạp lại cấu hình và đối chiếu tên, thứ tự và số mạng với danh sách đã lưu. Nếu khớp, Pi thử **mạng đã chọn → mạng vừa dùng** (nếu còn lưu và khác mạng đã chọn) **→ các mạng còn lại**. Mỗi mạng có khoảng 20 giây để kết nối và thêm khoảng 20 giây để nhận IPv4 sau khi trả địa chỉ cũ. Khi kết nối được hoặc đã thử hết, Pi bật lại chế độ tự động cho tất cả mạng. Lựa chọn này không đặt ưu tiên cố định.

Tiến trình nền bỏ qua tín hiệu ngắt phiên SSH để tiếp tục thử mạng. Nếu mất SSH, tìm IP theo hostname trong danh sách DHCP của router rồi kết nối lại bằng lệnh ở cách A với IP mới. Từ màn hình Pi hoặc phiên SSH mới, chạy bằng **sh hoặc Bash** để xem lần chuyển gần nhất:

```shell
cat /var/log/wifi-switch.log
```

Đối chiếu số mạng trong dòng `Đã kết nối WiFi` với danh sách ở mục **2**. Pi có thể đã kết nối lại mạng cũ thay vì mạng bạn chọn. Mỗi lần xác nhận chuyển mạng sẽ ghi đè nhật ký này.

### Kiểm tra kết nối sau khi lưu

Chạy lại menu và chọn **2** để đối chiếu danh sách đã lưu. Nếu đã hoãn nạp hoặc menu báo không thể nạp lại, kiểm tra dịch vụ ở bước đầu. Khi đã có đường truy cập dự phòng, chạy `wpa_cli -i wlan0 reconfigure` bằng **sh hoặc Bash** trên Pi. Kết quả `OK` chỉ xác nhận đã nạp cấu hình, không có nghĩa là Pi đã chuyển sang mạng mới.

Sau vài giây, kiểm tra bằng **sh hoặc Bash**:

```shell
wpa_cli -i wlan0 status | grep -E '^(ssid|wpa_state|ip_address)='
ip -4 addr show dev wlan0
ip route show dev wlan0
```

Đối chiếu `ssid` với mạng muốn dùng và tìm `wpa_state=COMPLETED`. Nếu Pi đã kết nối nhưng chưa truy cập được mạng, kiểm tra địa chỉ IPv4 và đường đi qua `wlan0`. Khi chuyển sang mạng khác, IP tĩnh, gateway và DNS đã đặt ở cách A có thể không còn phù hợp.

## Điều khiển quạt PWM trên Pi 5

Dùng trên **Raspberry Pi 5 thật** chạy Alpine Linux với OpenRC, quạt PWM cắm vào cổng **FAN**. Không dùng cho Pi 4 trong QEMU hay quạt nối trực tiếp vào nguồn 5 V. Đăng nhập bằng `root` trên Pi. Trong **sh hoặc Bash**, cài Bash và công cụ khóa `flock` nếu thiếu, rồi mở Bash:

```shell
apk add bash util-linux-misc
command -v flock
bash
```

### Xem nhiệt độ và thử mức quạt

Dán toàn bộ khối sau vào **Bash**. Lệnh cuối chỉ đọc trạng thái. Thay vì yêu cầu lưu `fan.sh`, hàm `fan` tạo một bản tạm trong `/run` để Bash có thể sao chép chính chương trình khi chọn `setup`. Bản tạm được xóa khi lệnh kết thúc. Hàm chỉ tồn tại trong phiên Bash này.

```shell
fan() (
    set -e
    tmp=$(mktemp /run/rpi5-fan.XXXXXX)
    trap 'rm -f "$tmp"' EXIT
    cat > "$tmp" <<'FAN_PROGRAM'
#!/bin/bash
# Raspberry Pi 5, Alpine Linux/OpenRC, quạt PWM cổng FAN.
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
service=rpi5-fan
program=/usr/local/bin/$service
init=/etc/init.d/$service
config=/etc/$service.level
enabled=/etc/runlevels/default/$service
snapshot=/run/$service.trips

fail() { echo "Lỗi: $*" >&2; exit 1; }
usage() { echo "Cách dùng: fan [status | set [0-4] | setup [0-4] | remove]"; }
validate() { [[ $1 =~ ^[0-4]$ ]] || fail 'Chỉ chọn mức từ 0 đến 4.'; }

find_fan() {
    local d link id
    zone='' fan='' hw='' trips=()
    for d in /sys/class/thermal/thermal_zone*; do
        if [[ -r $d/type && $(<"$d/type") == cpu-thermal ]]; then zone=$d; break; fi
    done
    [[ -n $zone && $(<"$zone/mode") == enabled ]] || fail 'Không tìm thấy vùng nhiệt CPU đang hoạt động.'
    for link in "$zone"/cdev[0-9]*; do
        [[ -L $link && $(<"$link/type") == pwm-fan ]] || continue
        id=$(<"${link}_trip_point")
        [[ $(<"$zone/trip_point_${id}_type") == active ]] || continue
        fan=$link
        trips+=("$zone/trip_point_${id}_temp")
    done
    [[ ${#trips[@]} == 4 && $(<"$fan/max_state") == 4 ]] || fail 'Cần quạt PWM với 4 ngưỡng active của Pi 5.'
    for d in /sys/class/hwmon/hwmon*; do
        if [[ -r $d/name && $(<"$d/name") == pwmfan ]]; then hw=$d; break; fi
    done
}

boot_level() {
    local level
    [[ -f $config ]] || fail 'Chưa cấu hình khởi động.'
    level=$(<"$config")
    validate "$level"
    echo "$level"
}

status() {
    find_fan
    local temp rpm='N/A' level=0 i
    temp=$(<"$zone/temp")
    if [[ -r $hw/fan1_input ]]; then rpm=$(<"$hw/fan1_input"); fi
    if [[ -f $snapshot ]]; then
        for i in 0 1 2 3; do
            if [[ $(<"${trips[i]}") == $((1000*(i+1))) ]]; then level=$((i+1)); fi
        done
    fi
    printf 'CPU: %d.%d°C | Quạt: %s/4 | %s RPM\n' "$((temp/1000))" "$((temp/100%10))" "$(<"$fan/cur_state")" "$rpm"
    echo "Mức tối thiểu hiện tại: $level (0 = tự động)"
    if [[ -L $enabled ]]; then
        level=$(boot_level)
        echo "Mức sau khi khởi động: $level (OpenRC)"
    else
        echo 'Sau khi khởi động: tự động (chưa setup)'
    fi
}

apply_level() {
    local level=$1 i target
    local -a base
    validate "$level"
    exec 9>/run/rpi5-fan.lock
    flock 9
    if [[ $level == 0 && ! -f $snapshot ]]; then return 0; fi
    find_fan
    # /run is reset at boot. Never overwrite the original thresholds on a level change.
    if [[ ! -f $snapshot ]]; then
        for i in 0 1 2 3; do base[i]=$(<"${trips[i]}"); done
        printf '%s\n' "${base[@]}" > "$snapshot.new"
        mv "$snapshot.new" "$snapshot"
    else
        mapfile -t base < "$snapshot"
    fi
    for i in 0 1 2 3; do
        [[ ${base[i]} =~ ^[0-9]+$ ]] && ((base[i] > 4000)) || fail 'Ngưỡng nhiệt gốc không hợp lệ.'
    done
    # Lower only active trips. The kernel still raises the fan at hotter trips;
    # never disable the thermal zone or touch the critical trip.
    for i in 3 2 1 0; do
        if ((i >= level)) && [[ $(<"${trips[i]}") != "${base[i]}" ]]; then
            echo "${base[i]}" > "${trips[i]}"
        fi
    done
    for ((i=0; i<level; i++)); do
        target=$((1000*(i+1)))
        if [[ $(<"${trips[i]}") != "$target" ]]; then echo "$target" > "${trips[i]}"; fi
    done
    if ((level == 0)); then rm -f "$snapshot"; fi
}

choose_level() {
    level=${1:-}
    if [[ -z $level ]]; then
        echo '0 = tự động | 1 = thấp | 2 = vừa | 3 = cao | 4 = tối đa'
        echo 'Khi CPU nóng, hệ thống vẫn có thể tăng tốc cao hơn mức đã chọn.'
        read -rp 'Chọn mức (Enter để hủy): ' level || exit 0
        [[ -n $level ]] || exit 0
    fi
    validate "$level"
}

setup() {
    find_fan
    command -v rc-update >/dev/null && command -v rc-service >/dev/null || fail 'Cần OpenRC.'
    if [[ ! $0 -ef $program ]]; then
        mkdir -p /usr/local/bin
        install -m 755 "$0" "$program"
    fi
    cat > "$init" <<'OPENRC'
#!/sbin/openrc-run
description="Raspberry Pi 5 CPU fan minimum level"
depend() { after hwdrivers modules; }
start() { /usr/local/bin/rpi5-fan boot; }
stop() { /usr/local/bin/rpi5-fan set 0; }
OPENRC
    chmod 755 "$init"
    echo "$level" > "$config.new"
    mv "$config.new" "$config"
    if [[ ! -L $enabled ]]; then rc-update add "$service" default; fi
    rc-service "$service" restart
    echo "Đã áp dụng và lưu mức $level cho các lần khởi động sau."
}

remove_setup() {
    if [[ -x $init ]] && rc-service "$service" status >/dev/null 2>&1; then
        rc-service "$service" stop
    fi
    apply_level 0
    if [[ -L $enabled ]]; then rc-update del "$service" default; fi
    rm -f "$init" "$config" "$program"
    echo 'Đã xóa cấu hình khởi động và trả quạt về tự động.'
}

(( EUID == 0 )) || fail 'Hãy chạy bằng root trên Raspberry Pi 5.'
[[ -r /proc/device-tree/model && $(tr -d '\000' < /proc/device-tree/model) == 'Raspberry Pi 5 '* ]] || fail 'Script dành cho Raspberry Pi 5.'
action=${1:-}
if [[ -z $action ]]; then
    status
    printf '\n%s\n' '1) Đặt mức tạm thời (đến lần reboot tiếp theo)'
    echo '2) Setup / đổi mức mặc định mỗi lần khởi động'
    echo '3) Xóa cấu hình và trả về tự động'
    echo '0) Thoát'
    read -rp 'Chọn chức năng: ' choice || exit 0
    case $choice in
        1) action=set ;;
        2) action=setup ;;
        3) read -rp 'Xóa cấu hình quạt đã cài [y/N]? ' confirm || exit 0
           [[ $confirm == [yY] ]] || exit 0
           action=remove ;;
        0|'') exit 0 ;;
        *) fail 'Lựa chọn không hợp lệ.' ;;
    esac
fi
case $action in
    status) status ;;
    set) choose_level "${2:-}"; apply_level "$level"; echo "Đã áp dụng mức $level, không thay đổi cấu hình khởi động." ;;
    setup) choose_level "${2:-}"; setup ;;
    remove) remove_setup ;;
    boot) level=$(boot_level); apply_level "$level" ;;
    *) usage; exit 1 ;;
esac
FAN_PROGRAM
    bash "$tmp" "$@"
)
fan status
```

Đọc `Quạt: …/4` để biết mức thực tế. `N/A` nghĩa là không đọc được cảm biến RPM, không nhất thiết quạt đã dừng. Nếu thiếu vùng nhiệt `cpu-thermal` đang bật hoặc bốn ngưỡng `active` của `pwm-fan`, kiểm tra lại kết nối và trình điều khiển trước khi tiếp tục.

Trong **cùng phiên Bash**, chạy `fan` để mở menu. Chọn **1** để thử, **2** để lưu, **3** để gỡ (xác nhận bằng `y`) hoặc **0** để thoát. Khi được hỏi mức, nhấn Enter để hủy. Ví dụ thử mức vừa mà không lưu:

```shell
fan set 2
fan status
```

Mức **0** trả quyền điều khiển cho kernel, không ép quạt dừng. Các mức **1–4** lần lượt là thấp, vừa, cao và tối đa. Đây là mức tối thiểu: CPU nóng lên thì quạt vẫn có thể quay nhanh hơn. Chương trình hạ các ngưỡng làm mát tương ứng xuống 1–4 °C, không đổi ngưỡng nhiệt nguy cấp.

> Không xóa `/run/rpi5-fan.trips` hoặc dùng công cụ khác sửa ngưỡng nhiệt trong lúc thử. Tệp này giữ ngưỡng gốc để `fan set 0` khôi phục trong phiên khởi động hiện tại. Lệnh `set` không đổi mức đã lưu cho lần khởi động sau.

### Lưu mức quạt với OpenRC

Sau khi thử, trong **cùng phiên Bash**, thay `2` bằng mức muốn lưu. `setup` ghi đè chương trình `/usr/local/bin/rpi5-fan`, dịch vụ `/etc/init.d/rpi5-fan` và cấu hình `/etc/rpi5-fan.level`, thêm dịch vụ vào runlevel `default` rồi khởi động lại dịch vụ ngay.

```shell
fan setup 2
fan status
```

Kiểm tra dòng `Mức sau khi khởi động: 2 (OpenRC)`. Sau lần khởi động tiếp theo, dùng **sh hoặc Bash** với quyền `root`, không cần dán lại hàm:

```shell
rc-service rpi5-fan status
/usr/local/bin/rpi5-fan status
```

Dịch vụ phải báo `started`. Đối chiếu mức tối thiểu hiện tại với mức đã lưu, không dùng số RPM để suy ra mức cấu hình.

### Gỡ dịch vụ và trả về tự động

Nếu chỉ thử tạm thời, chạy `fan set 0` trong phiên Bash ban đầu. Nếu đã cài dịch vụ, lệnh `remove` dưới đây **xóa ngay cả chương trình, dịch vụ và cấu hình mà không hỏi lại**. Chạy bằng **sh hoặc Bash** với quyền `root` trên Pi:

```shell
/usr/local/bin/rpi5-fan remove
```

Dán lại khối định nghĩa `fan` trong Bash nếu đã đổi phiên. `fan status` phải báo mức tối thiểu `0` và `tự động (chưa setup)`.
